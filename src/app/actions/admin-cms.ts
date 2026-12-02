"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { floatingContactSchema, footerMenuSchema, mainMenuSchema } from "@/lib/cms/menu";
import { contentSchema, HOME_SLUG, RESERVED_SLUGS } from "@/lib/cms/schema";
import { pagesUsingMedia } from "@/lib/cms/media-usage";
import { fail, invalid, type ActionResult } from "@/lib/errors";
import { slugify } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";
import { validateImage } from "@/lib/uploads";

const uuid = z.uuid();
const bad = (what: string) => ({ ok: false as const, error: `${what} invalide.` });
const done = (message?: string) => ({ ok: true as const, data: undefined, message });

async function adminDb() {
  const session = await requireAdmin();
  return { db: await createClient(), userId: session.user.id };
}

function refreshSite() {
  revalidatePath("/", "layout");
}

const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Adresse : lettres minuscules, chiffres et tirets uniquement.")
  .max(160);
const kindField = z.enum(["page", "post"]);

// ------------------------------------------------------------------ pages & posts
export async function createPage(kind: "page" | "post", title: string): Promise<ActionResult<{ id: string }>> {
  const { db, userId } = await adminDb();
  if (!kindField.safeParse(kind).success) return bad("Type");
  const cleanTitle = String(title ?? "").trim().slice(0, 160);
  if (!cleanTitle) return { ok: false, error: "Donnez un titre.", fieldErrors: { title: "Le titre est requis." } };
  let slug = slugify(cleanTitle) || "page";
  if (kind === "page" && RESERVED_SLUGS.includes(slug)) slug = `${slug}-1`;
  const draft = { title: cleanTitle, description: "", image: null, excerpt: "", blocks: [] };
  const { data, error } = await db
    .from("pages")
    .insert({ kind, slug, draft, author_id: kind === "post" ? userId : null })
    .select("id")
    .single();
  if (error) return fail(error);
  return { ok: true, data, message: kind === "post" ? "Article créé" : "Page créée" };
}

const pageMetaSchema = z.object({ slug: slugField, category_id: z.uuid().nullable() });

export async function savePageDraft(id: string, input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Page");
  const raw = (input ?? {}) as { meta?: unknown; content?: unknown };
  const meta = pageMetaSchema.safeParse(raw.meta);
  if (!meta.success) return invalid(meta.error);
  const content = contentSchema.safeParse(raw.content);
  if (!content.success) return invalid(content.error);

  const { data: page } = await db.from("pages").select("kind, slug").eq("id", id).single();
  if (!page) return { ok: false, error: "Page introuvable." };
  // The home page keeps its address; other pages cannot take one already used by the app.
  const home = page.kind === "page" && page.slug === HOME_SLUG;
  const slug = home ? HOME_SLUG : meta.data.slug;
  if (page.kind === "page" && !home && RESERVED_SLUGS.includes(slug)) {
    return { ok: false, error: "Cette adresse est réservée par le site.", fieldErrors: { slug: "Adresse réservée : choisissez-en une autre." } };
  }
  const { error } = await db
    .from("pages")
    .update({ slug, draft: content.data, category_id: page.kind === "post" ? meta.data.category_id : null })
    .eq("id", id);
  if (error) return fail(error);
  return done("Brouillon enregistré");
}

/** Publishes the saved draft now, or at `publishAt` (ISO string built in the browser's time zone). */
export async function publishPage(id: string, publishAt: string | null): Promise<ActionResult> {
  const { db, userId } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Page");
  let when = new Date();
  if (publishAt) {
    const parsed = z.iso.datetime({ offset: true }).safeParse(publishAt);
    if (!parsed.success) return bad("Date de publication");
    when = new Date(parsed.data);
    if (when.getTime() < Date.now() - 60_000) return { ok: false, error: "La date de publication programmée est déjà passée." };
  }
  const { data: page } = await db.from("pages").select("draft").eq("id", id).single();
  if (!page) return { ok: false, error: "Page introuvable." };
  const content = contentSchema.safeParse(page.draft);
  if (!content.success) return { ok: false, error: "Le brouillon contient des erreurs : corrigez-le et enregistrez-le avant de publier." };
  const { error } = await db.from("page_versions").insert({ page_id: id, content: content.data, publish_at: when.toISOString(), created_by: userId });
  if (error) return fail(error);
  refreshSite();
  return done(publishAt ? "Publication programmée" : "Page publiée");
}

/** Republishes an old snapshot now (history is never rewritten) and loads it into the draft. */
export async function restoreVersion(versionId: string): Promise<ActionResult> {
  const { db, userId } = await adminDb();
  if (!uuid.safeParse(versionId).success) return bad("Version");
  const { data: version } = await db.from("page_versions").select("page_id, content").eq("id", versionId).single();
  if (!version) return { ok: false, error: "Version introuvable." };
  const { error } = await db.from("page_versions").insert({ page_id: version.page_id, content: version.content, created_by: userId });
  if (error) return fail(error);
  const { error: e } = await db.from("pages").update({ draft: version.content }).eq("id", version.page_id);
  if (e) return fail(e);
  refreshSite();
  return done("Version restaurée et remise en ligne");
}

export async function cancelScheduled(versionId: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(versionId).success) return bad("Version");
  const { data, error } = await db.from("page_versions").delete().eq("id", versionId).gt("publish_at", new Date().toISOString()).select("id");
  if (error) return fail(error);
  if (!data.length) return { ok: false, error: "Cette version est déjà en ligne : restaurez une autre version à la place." };
  refreshSite();
  return done("Publication programmée annulée");
}

async function isHome(db: Awaited<ReturnType<typeof createClient>>, id: string) {
  const { data } = await db.from("pages").select("kind, slug").eq("id", id).single();
  return data?.kind === "page" && data.slug === HOME_SLUG;
}

export async function setPageActive(id: string, active: boolean): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Page");
  if (!active && (await isHome(db, id))) return { ok: false, error: "La page d'accueil ne peut pas être mise hors ligne." };
  const { error } = await db.from("pages").update({ is_active: active === true }).eq("id", id);
  if (error) return fail(error);
  refreshSite();
  return done(active ? "Remise en ligne" : "Mise hors ligne");
}

export async function deletePage(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Page");
  if (await isHome(db, id)) return { ok: false, error: "La page d'accueil ne peut pas être supprimée." };
  const { error } = await db.from("pages").delete().eq("id", id);
  if (error) return fail(error);
  refreshSite();
  return done("Supprimé");
}

// ------------------------------------------------------------------ blog categories
export async function saveBlogCategory(name: string): Promise<ActionResult> {
  const { db } = await adminDb();
  const clean = String(name ?? "").trim().slice(0, 80);
  const slug = slugify(clean);
  if (!clean || !slug) return { ok: false, error: "Nom de catégorie requis." };
  const { error } = await db.from("blog_categories").insert({ name: clean, slug });
  if (error) return fail(error);
  refreshSite();
  return done("Catégorie ajoutée");
}

export async function deleteBlogCategory(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Catégorie");
  const { error } = await db.from("blog_categories").delete().eq("id", id);
  if (error) return fail(error);
  refreshSite();
  return done("Catégorie supprimée");
}

// ------------------------------------------------------------------ media library
const MAX_IMAGE = 5 * 1024 * 1024;
const mediaSchema = z.object({
  alt: z.string().trim().min(1, "La description du média est obligatoire.").max(200),
  folder: z.string().trim().min(1, "Dossier requis.").max(60),
  focus: z.string().regex(/^(100|\d{1,2})% (100|\d{1,2})%$/, "Point focal invalide.").default("50% 50%"),
});

export async function uploadMedia(formData: FormData): Promise<ActionResult<{ id: string; url: string; alt: string; focus: string }>> {
  const { db, userId } = await adminDb();
  const meta = mediaSchema.safeParse({ alt: formData.get("alt"), folder: formData.get("folder") || "Général" });
  if (!meta.success) return invalid(meta.error);
  const checked = await validateImage(formData.get("file"), ["image/jpeg", "image/png", "image/webp", "image/avif"], MAX_IMAGE);
  if (!checked.ok) return checked;
  const path = `media/${crypto.randomUUID()}.${checked.image.ext}`;
  const { error: upErr } = await db.storage.from("catalog").upload(path, checked.image.bytes, { contentType: checked.image.type });
  if (upErr) return { ok: false, error: `Envoi impossible : ${upErr.message}` };
  const url = db.storage.from("catalog").getPublicUrl(path).data.publicUrl;
  const { data, error } = await db.from("media").insert({ ...meta.data, url, storage_path: path, created_by: userId }).select("id, url, alt, focus").single();
  if (error) {
    await db.storage.from("catalog").remove([path]);
    return fail(error);
  }
  refreshSite();
  return { ok: true, data, message: "Image ajoutée à la médiathèque" };
}

export async function registerVideoMedia(input: unknown): Promise<ActionResult<{ id: string; url: string; alt: string; focus: string }>> {
  const { db, userId } = await adminDb();
  const parsed = z.object({
    alt: z.string().trim().min(1, "La description du média est obligatoire.").max(200),
    folder: z.string().trim().min(1, "Dossier requis.").max(60),
    storage_path: z.string().regex(/^media\/[0-9a-f-]{36}\.mp4$/i, "Chemin MP4 invalide."),
  }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const fileName = parsed.data.storage_path.slice("media/".length);
  const { data: objects, error: listError } = await db.storage.from("catalog").list("media", { search: fileName, limit: 10 });
  if (listError) return { ok: false, error: "Vérification du fichier impossible : " + listError.message };
  if (!objects?.some((object) => object.name === fileName)) return { ok: false, error: "Le fichier MP4 téléversé est introuvable." };
  const url = db.storage.from("catalog").getPublicUrl(parsed.data.storage_path).data.publicUrl;
  const { data, error } = await db.from("media").insert({ alt: parsed.data.alt, folder: parsed.data.folder, focus: "50% 50%", url, storage_path: parsed.data.storage_path, media_type: "video", created_by: userId }).select("id, url, alt, focus").single();
  if (error) return fail(error);
  refreshSite();
  return { ok: true, data, message: "Vidéo MP4 ajoutée à la médiathèque" };
}
export async function updateMedia(id: string, input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Média");
  const parsed = mediaSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await db.from("media").update(parsed.data).eq("id", id);
  if (error) return fail(error);
  refreshSite();
  return done("Média mis à jour");
}

export async function deleteMedia(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Média");
  const { data: media } = await db.from("media").select("storage_path").eq("id", id).single();
  if (!media) return { ok: false, error: "Média introuvable." };
  // Pages keep a copy of the media URL: refuse to break a draft, the live version or a scheduled one.
  // shortcut: scans every page and version in memory, fine for hundreds of rows; move to SQL if versions reach tens of thousands.
  const [{ data: pages, error: pagesError }, { data: versions, error: versionsError }] = await Promise.all([
    db.from("pages").select("id, draft"),
    db.from("page_versions").select("page_id, content, publish_at"),
  ]);
  const readError = pagesError ?? versionsError;
  if (readError) return fail(readError);
  const usedBy = pagesUsingMedia(media.storage_path, pages ?? [], versions ?? []);
  if (usedBy.size) {
    const titles = (pages ?? []).filter((p) => usedBy.has(p.id)).map((p) => `« ${(p.draft as { title?: string } | null)?.title || "Sans titre"} »`);
    return { ok: false, error: `Ce média est encore utilisé par ${titles.join(", ")} (brouillon, version en ligne ou programmée) : retirez-le, publiez, puis supprimez-le.` };
  }
  const { error } = await db.from("media").delete().eq("id", id);
  if (error) return fail(error);
  await db.storage.from("catalog").remove([media.storage_path]);
  refreshSite();
  return done("Média supprimé");
}

// ------------------------------------------------------------------ FAQ
const faqSchema = z.object({
  theme: z.string().trim().min(1, "Le thème est requis.").max(80),
  question: z.string().trim().min(1, "La question est requise.").max(300),
  answer: z.string().trim().min(1, "La réponse est requise.").max(4000),
  sort_order: z.coerce.number().int().min(0).max(10_000),
  is_active: z.boolean(),
});

export async function saveFaq(id: string | null, input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  if (id && !uuid.safeParse(id).success) return bad("Question");
  const parsed = faqSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { error } = id ? await db.from("faq_items").update(parsed.data).eq("id", id) : await db.from("faq_items").insert(parsed.data);
  if (error) return fail(error);
  refreshSite();
  return done("Question enregistrée");
}

export async function deleteFaq(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Question");
  const { error } = await db.from("faq_items").delete().eq("id", id);
  if (error) return fail(error);
  refreshSite();
  return done("Question supprimée");
}

// ------------------------------------------------------------------ testimonials
const testimonialSchema = z
  .object({
    author_name: z.string().trim().min(1, "Le nom est requis.").max(120),
    author_context: z.string().trim().max(160),
    quote: z.string().trim().min(1, "Le témoignage est requis.").max(1000),
    rating: z.coerce.number().int().min(0).max(5),
    consent_on: z.union([z.literal(""), z.iso.date("Date invalide.")]),
    is_published: z.boolean(),
    sort_order: z.coerce.number().int().min(0).max(10_000),
  })
  .refine((t) => !t.is_published || t.consent_on, { path: ["consent_on"], message: "Indiquez la date de l'accord du client pour publier." });

export async function saveTestimonial(id: string | null, input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  if (id && !uuid.safeParse(id).success) return bad("Témoignage");
  const parsed = testimonialSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const values = { ...v, author_context: v.author_context || null, rating: v.rating || null, consent_on: v.consent_on || null };
  const { error } = id ? await db.from("testimonials").update(values).eq("id", id) : await db.from("testimonials").insert(values);
  if (error) return fail(error);
  refreshSite();
  return done("Témoignage enregistré");
}

export async function deleteTestimonial(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Témoignage");
  const { error } = await db.from("testimonials").delete().eq("id", id);
  if (error) return fail(error);
  refreshSite();
  return done("Témoignage supprimé");
}

// ------------------------------------------------------------------ navigation (lot 2)
/** Saves the main menu or the footer menu; changes go live immediately (no versions). */
export async function saveMenu(key: "main" | "footer", items: unknown): Promise<ActionResult> {
  const { db, userId } = await adminDb();
  const parsed = (key === "main" ? mainMenuSchema : key === "footer" ? footerMenuSchema : null)?.safeParse(items);
  if (!parsed) return bad("Menu");
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await db.from("menus").upsert({ key, items: parsed.data, updated_by: userId });
  if (error) return fail(error);
  refreshSite();
  return done(key === "main" ? "Menu principal publié" : "Pied de page publié");
}

export async function saveCatalogFilters(labels: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = z.array(z.string().trim().min(1).max(80)).max(8, "8 filtres maximum.").safeParse(labels);
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await db.from("company_settings").update({ catalog_filters: [...new Set(parsed.data)] }).eq("id", 1);
  if (error) return fail(error);
  refreshSite();
  return done("Filtres du catalogue enregistrés");
}

export async function saveFloatingContact(input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = floatingContactSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await db.from("company_settings").update({ floating_contact: parsed.data }).eq("id", 1);
  if (error) return fail(error);
  refreshSite();
  return done("Bouton de contact enregistré");
}
