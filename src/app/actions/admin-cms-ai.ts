"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createPage } from "@/app/actions/admin-cms";
import { AI_BLOCK_TYPES as AI_TYPES, blockSchema, contentSchema, type Block, type CmsImage } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/errors";

type AiBlockType = (typeof AI_TYPES)[number];

const inputSchema = z.object({
  prompt: z.string().trim().min(10, "Décrivez le bloc en au moins 10 caractères.").max(1500, "1 500 caractères maximum."),
  type: z.enum(AI_TYPES).nullable(),
  count: z.coerce.number().int().min(1).max(4),
  pageTitle: z.string().trim().max(160).default(""),
});

const ICONS = "check, shield, messages, truck, headset, star, calendar, sparkles";
// Display settings shared by hero, cta and animated ("auto" keeps the presentation's own look).
const DISPLAY = `effect: "auto" | "rise" | "fade" | "zoom" | "slide" | "reveal", title_size: "auto" | "s" | "m" | "l" | "xl", text_size: "auto" | "s" | "m" | "l"`;
const DISPLAY_RULE = "Champs effect / title_size / text_size : choisis-les selon le ton (ouverture marquante : zoom ou reveal et grand titre ; section sobre : fade ou auto). Varie les effets d'une section à l'autre.";
// Field shapes the model must follow, per type (images and product ids are always left empty).
const SPEC = `
hero: { variant: "overlay" | "centered" | "split" | "bottom" | "minimal" | "reverse" | "boxed" | "glass", ${DISPLAY}, eyebrow, title (entourez un mot clé de *astérisques* pour le doré), text (≤ 400 car.), primary_label, primary_href, secondary_label, secondary_href }
text: { eyebrow, title, body, cta_label, cta_href }
custom: { eyebrow, title, body, variant: "plain" | "soft" | "dark", image_side: "left" | "right", cta_label, cta_href }
cta: { variant: "dark" | "light" | "band" | "card" | "gold" | "split" | "outline" | "minimal", ${DISPLAY}, title, text, cta_label, cta_href }
features: { title, variant: "steps" | "icons", items: [{ title, text, icon }] (1 à 8) }
process: { title, text, items: [{ title, text, icon }] (2 à 6 étapes) }
services: { title, text, items: [{ title, text, icon }] (1 à 6), cta_label, cta_href }
advantages: { title, items: [{ title, text, icon }] (2 à 8) }
packages: { title, text, packages: [{ name, description, indicative_price: "" }] (1 à 4), cta_label, cta_href }`;

const SYSTEM = [
  "Tu rédiges des sections de page web pour ESIL-LOCATION, loueur de matériel événementiel (mariages, anniversaires, séminaires, réceptions).",
  "Ton : professionnel, chaleureux, concret, en français correct avec accents. Phrases courtes, pas de jargon ni de superlatifs creux.",
  "N'invente jamais de prix, chiffres, délais, zones, labels, avis clients ou garanties : laisse indicative_price vide et reste général sur ces points.",
  "Champ « body » : texte riche simple — ligne vide entre paragraphes, « ## » pour un sous-titre, « - » pour une liste, **gras**. 60 à 220 mots.",
  "Liens autorisés uniquement : /catalogue, /demande-de-devis, /contact, /faq, /blog, ou une ancre #nom.",
  `Icônes autorisées pour les éléments : ${ICONS}.`,
  DISPLAY_RULE,
  "Types de blocs et champs attendus :",
  SPEC,
  'Réponds uniquement en JSON valide, sans markdown : { "blocks": [ { "type": "...", ...champs } ] }.',
].join("\n");

type OpenRouterResponse = {
  choices?: { message?: { content?: string | null } }[];
  usage?: { cost?: number | string };
  error?: { message?: string };
};

/** Sends one JSON-mode chat request to OpenRouter with the page builder's model; returns the raw answer and its cost. */
async function askModel(system: string, user: string, maxTokens: number, timeoutMs: number): Promise<{ ok: true; content: string | null | undefined; cost: number | null } | { ok: false; error: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return { ok: false, error: "La clé OPENROUTER_API_KEY n'est pas configurée sur le serveur." };

  const model = await blockModel();
  if (!model) return { ok: false, error: "Aucun modèle OpenRouter choisi : réglez-le dans Admin › Intelligence artificielle." };

  let payload: OpenRouterResponse;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "https://esil-location.fr",
        "X-Title": "ESIL-LOCATION Page Builder",
      },
      body: JSON.stringify({
        model,
        temperature: 0.6,
        // shortcut: fixed output cap, no budget ledger like the SEO agent; add one if editors generate at volume.
        max_tokens: maxTokens,
        usage: { include: true },
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    payload = (await response.json()) as OpenRouterResponse;
    if (!response.ok) return { ok: false, error: `OpenRouter (${response.status}) : ${payload.error?.message ?? "requête refusée"}` };
  } catch {
    return { ok: false, error: "OpenRouter n'a pas répondu à temps. Réessayez." };
  }
  const cost = Number(payload.usage?.cost);
  return { ok: true, content: payload.choices?.[0]?.message?.content, cost: Number.isFinite(cost) ? cost : null };
}

/** The cover image model chosen in Admin › Intelligence artificielle, else the env var, else Gemini Flash Image. */
async function imageModel(db: Awaited<ReturnType<typeof createClient>>): Promise<string> {
  const { data } = await db.from("company_settings").select("cms_ai_image_model").eq("id", 1).maybeSingle();
  return data?.cms_ai_image_model || process.env.OPENROUTER_IMAGE_MODEL || "google/gemini-2.5-flash-image";
}
const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_COVER = 8 * 1024 * 1024;

/**
 * Generates a 16:9 cover photo with an OpenRouter image model and stores it in the media library (folder « Blog »).
 * Returns null on any failure: the article is still saved, without a cover.
 */
async function generateCover(db: Awaited<ReturnType<typeof createClient>>, userId: string, description: string, alt: string): Promise<{ image: CmsImage; cost: number | null } | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || !description) return null;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "https://esil-location.fr", "X-Title": "ESIL-LOCATION Page Builder" },
      body: JSON.stringify({
        model: await imageModel(db),
        modalities: ["image", "text"],
        image_config: { aspect_ratio: "16:9" },
        usage: { include: true },
        messages: [{ role: "user", content: [
          "Create a single photorealistic photograph, indistinguishable from a real photo taken by a professional event photographer on a full-frame camera.",
          "Landscape 16:9 framing, natural and believable light, true-to-life colours and textures (linen, wood, glass, metal), correct perspective and proportions, realistic shadows and reflections, subtle depth of field.",
          "Strictly no text, letters, logos, signs, watermarks or screens; no illustration, painting, 3D render, CGI or over-saturated look; no distorted objects; no close-up faces (people, if any, only from behind or blurred in the distance).",
          `Scene: ${description}`,
        ].join("\n") }],
      }),
      signal: AbortSignal.timeout(90000),
      cache: "no-store",
    });
    const payload = (await response.json()) as OpenRouterResponse & { choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[] };
    const match = /^data:(image\/[a-z]+);base64,(.+)$/.exec(payload.choices?.[0]?.message?.images?.[0]?.image_url?.url ?? "");
    const ext = match && IMAGE_TYPES[match[1]];
    if (!response.ok || !match || !ext) return null;
    const bytes = Buffer.from(match[2], "base64");
    if (!bytes.length || bytes.length > MAX_COVER) return null;

    const path = `media/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await db.storage.from("catalog").upload(path, bytes, { contentType: match[1] });
    if (upErr) return null;
    const url = db.storage.from("catalog").getPublicUrl(path).data.publicUrl;
    const { error } = await db.from("media").insert({ alt, folder: "Blog", focus: "50% 50%", url, storage_path: path, created_by: userId });
    if (error) {
      await db.storage.from("catalog").remove([path]);
      return null;
    }
    const cost = Number(payload.usage?.cost);
    return { image: { url, alt, focus: "50% 50%" }, cost: Number.isFinite(cost) ? cost : null };
  } catch {
    return null;
  }
}

/** Asks OpenRouter for new page blocks. Nothing is saved: the editor inserts them into the unsaved draft. */
export async function generateBlocksWithAi(input: unknown): Promise<ActionResult<{ blocks: Block[]; costUsd: number | null; dropped: number }>> {
  await requireAdmin();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Demande invalide." };
  const { prompt, type, count, pageTitle } = parsed.data;

  const request = [
    pageTitle && `Page : « ${pageTitle} ».`,
    type ? `Génère exactement ${count} bloc(s) de type « ${type} ».` : `Génère ${count} bloc(s) ; choisis pour chacun le type le plus adapté parmi : ${AI_TYPES.join(", ")}.`,
    `Demande de l'administrateur : ${prompt}`,
  ].filter(Boolean).join("\n");

  const answer = await askModel(SYSTEM, request, 3000, 60000);
  if (!answer.ok) return answer;

  const raw = parseBlocks(answer.content);
  const blocks = raw
    .filter((b) => AI_TYPES.includes(b.type as AiBlockType) && (!type || b.type === type))
    .slice(0, count)
    .map((b) => blockSchema.safeParse({ ...b, id: crypto.randomUUID().slice(0, 8), anchor: "", hidden: false, image: null, product_ids: [] }))
    .filter((r) => r.success)
    .map((r) => r.data);

  if (!blocks.length) return { ok: false, error: "L'IA n'a pas produit de bloc exploitable. Reformulez la demande ou changez de modèle." };
  return { ok: true, data: { blocks, costUsd: answer.cost, dropped: Math.min(raw.length, count) - blocks.length } };
}

// ------------------------------------------------------------------ whole page

/** Block types a whole generated page may use: text-only ones, plus sections filled from the live catalogue, reviews and FAQ. */
const PAGE_TYPES = [...AI_TYPES, "animated", "categories", "products", "testimonials", "faq"] as const;

const PAGE_SPEC = `
hero: { variant: "overlay" | "centered" | "split" | "bottom" | "minimal" | "reverse" | "boxed" | "glass", ${DISPLAY}, eyebrow, title (un mot clé entre *astérisques* s'affiche en doré), text (≤ 400 car.), primary_label, primary_href, secondary_label, secondary_href }
animated: { variant: "centered" | "left" | "bottom" | "split" | "card", effect: "rise" | "fade" | "zoom" | "slide" | "reveal", title_size: "auto" | "s" | "m" | "l" | "xl", text_size: "s" | "m" | "l", overlay_style: "auto" | "flat" | "gold" | "light", eyebrow, title (un mot clé entre *astérisques*), text (≤ 400 car.), height: "screen" | "large", words: "Mot 1\\nMot 2\\n…" (4 à 8 mots ou courtes expressions, un par ligne, défilent en bandeau), speed: "slow" | "normal" | "fast", cta_label, cta_href }
text: { variant: "classic" | "centered" | "highlight", eyebrow, title, body, cta_label, cta_href }
custom: { variant: "plain" | "soft" | "dark", eyebrow, title, body, cta_label, cta_href }
cta: { variant: "dark" | "light" | "band" | "card" | "gold" | "split" | "outline" | "minimal", ${DISPLAY}, title, text, cta_label, cta_href }
features: { variant: "steps" | "icons" | "bento" | "numbered" | "split" | "glow" | "minimal", title, items: [{ title, text, icon }] (2 à 8) }
process: { variant: "cards" | "timeline" | "bento" | "numbered" | "split" | "glow" | "minimal", title, text, items: [{ title, text, icon }] (2 à 6 étapes) }
services: { variant: "cards" | "list" | "bento" | "numbered" | "split" | "glow" | "minimal", title, text, items: [{ title, text, icon }] (2 à 6), cta_label, cta_href }
advantages: { variant: "cards" | "dark" | "inline" | "bento" | "numbered" | "split" | "glow" | "minimal", title, items: [{ title, text, icon }] (2 à 8) }
packages: { variant: "cards" | "featured" | "rows" | "dark" | "first" | "outline" | "duo" | "carousel", title, text, packages: [{ name, description, indicative_price: "" }] (2 à 4), cta_label, cta_href }
categories: { variant: "grid" | "cards" | "carousel" | "mosaic" | "list" | "circles" | "accordion" | "banners" | "pills", title, limit (3 à 8), link_label, link_href } — affiche les vraies catégories du catalogue
products: { variant: "grid" | "carousel" | "duo" | "compact" | "bento" | "staggered" | "dark", title, source: "featured", limit (4 à 8), link_label, link_href } — affiche les vrais produits mis en avant
testimonials: { variant: "cards" | "quotes" | "spotlight" | "masonry" | "carousel" | "bubbles" | "rating", title, limit (3) } — affiche les vrais avis publiés
faq: { variant: "list" | "split" | "cards" | "columns" | "dark" | "boxed" | "numbered", title } — affiche la vraie FAQ du site`;

const PAGE_SYSTEM = [
  "Tu conçois des pages web complètes pour ESIL-LOCATION, loueur de matériel événementiel (mariages, anniversaires, séminaires, réceptions).",
  "Ton : professionnel, chaleureux, concret, en français correct avec accents. Phrases courtes, pas de jargon ni de superlatifs creux.",
  "N'invente jamais de prix, chiffres, délais, zones, labels, avis clients ou garanties : laisse indicative_price vide et reste général sur ces points.",
  "Compose une page de 5 à 8 sections qui raconte une histoire : ouvre par « hero » ou « animated », termine par « cta ».",
  "Varie le rythme : alterne sections claires et sombres et présentations (variant) différentes, jamais deux fois le même type à la suite.",
  "Champ « body » : texte riche simple — ligne vide entre paragraphes, « ## » pour un sous-titre, « - » pour une liste, **gras**. 60 à 220 mots.",
  "Liens autorisés uniquement : /catalogue, /demande-de-devis, /contact, /faq, /blog, ou une ancre #nom.",
  `Icônes autorisées pour les éléments : ${ICONS}.`,
  DISPLAY_RULE,
  "Types de sections et champs attendus :",
  PAGE_SPEC,
  'Réponds uniquement en JSON valide, sans markdown : { "title": "titre de la page (≤ 80 car.)", "seo_title": "titre pour Google (≤ 60 car.)", "description": "description pour Google (≤ 160 car.)", "blocks": [ { "type": "...", ...champs } ] }.',
].join("\n");

/** A generated blog article is one long formatted text (a single text block), not a composed page. */
const POST_SYSTEM = [
  "Tu rédiges des articles de blog pour ESIL-LOCATION, loueur de matériel événementiel (mariages, anniversaires, séminaires, réceptions).",
  "But : conseiller et inspirer le lecteur, puis l'amener naturellement vers le catalogue ou une demande de devis. Pas de ton publicitaire.",
  "Ton : expert, chaleureux, concret, en français correct avec accents. Phrases courtes, exemples pratiques, pas de superlatifs creux.",
  "N'invente jamais de prix, chiffres, statistiques, délais, études, avis clients ou garanties.",
  "Écris UN SEUL texte continu de 700 à 1 200 mots, mis en forme, comme un vrai article :",
  "- une introduction de 2 ou 3 paragraphes qui pose le sujet (sans intertitre) ;",
  "- 3 à 6 parties, chacune ouverte par un intertitre « ## » et faite de paragraphes ;",
  "- au moins une liste « - » (checklist, étapes ou conseils) là où elle aide le lecteur ;",
  "- une conclusion qui invite à consulter le catalogue ou à demander un devis.",
  "Mise en forme autorisée : ligne vide entre paragraphes, « ## » en début de ligne pour un intertitre, « - » en début de ligne pour une liste, **gras** pour quelques mots clés, et les liens produits décrits ci-dessous. Rien d'autre (pas de HTML, pas de #).",
  "Matériel du catalogue : la demande liste les produits réellement loués, chacun avec une référence (P1, P2…).",
  "- Quand l'article parle d'un matériel présent dans cette liste, cite-le avec un lien sous la forme [nom du produit](P12), à sa première mention seulement. Ne cite jamais un produit absent de la liste comme s'il était loué.",
  '- Dans "products", donne les références des 3 à 8 produits les plus utiles au lecteur (ceux cités en priorité), ou [] si aucun ne correspond au sujet.',
  "Photo de couverture : rédige en anglais une description précise d'UNE photographie réelle qui illustre le sujet principal de l'article, comme pour un magazine de réception haut de gamme :",
  "- la scène exacte (type d'événement, lieu, intérieur ou extérieur, saison, moment de la journée) cohérente avec l'article ;",
  "- le matériel visible au premier plan, en reprenant de préférence les produits cités (matières, couleurs, formes réalistes, disposition crédible) ;",
  "- la lumière (naturelle, heure dorée, bougies…), le cadrage (plan large, plongée légère…), l'objectif (35 mm ou 50 mm) et la profondeur de champ ;",
  "- pas de texte, logo, panneau ni écran ; personnes absentes ou seulement de dos ou floues au loin ; pas d'effet illustration, 3D ou rendu artificiel.",
  'Réponds uniquement en JSON valide, sans markdown autour : { "title": "titre de l\'article (≤ 90 car.)", "seo_title": "titre pour Google (≤ 60 car.)", "description": "description pour Google (≤ 160 car.)", "excerpt": "résumé affiché dans la liste du blog (≤ 280 car.)", "body": "le texte complet de l\'article", "products": ["P12", "P3"], "cover_prompt": "photo description in English (≤ 700 car.)", "cover_alt": "texte alternatif de la photo, en français (≤ 150 car.)" }.',
].join("\n");

const pageInputSchema = z.object({
  kind: z.enum(["page", "post"]).default("page"),
  prompt: z.string().trim().min(20, "Décrivez le contenu en au moins 20 caractères.").max(3000, "3 000 caractères maximum."),
  title: z.string().trim().max(160).default(""),
  // Blog category of a generated article (Blog › Catégories); ignored for pages.
  categoryId: z.uuid().nullable().default(null),
  // Articles only: also generate a cover photo.
  cover: z.boolean().default(false),
});

/**
 * Writes a whole page with OpenRouter and saves it as a new, unpublished draft (the admin reviews it in the editor).
 * Media and product ids are never taken from the model: images stay empty, product sections use the featured products.
 */
export async function generatePageWithAi(input: unknown): Promise<ActionResult<{ id: string; blocks: number; costUsd: number | null }>> {
  const session = await requireAdmin();
  const parsed = pageInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Demande invalide.", fieldErrors: { [String(parsed.error.issues[0]?.path[0] ?? "prompt")]: parsed.error.issues[0]?.message ?? "" } };
  const { kind, prompt, title, categoryId, cover } = parsed.data;
  const post = kind === "post";

  const db = await createClient();
  // Articles: the live catalogue, as short references (P1, P2…) the model cites; mapped back to real products below.
  // shortcut: first 300 active products (featured first); switch to a search step if the catalogue grows past that.
  const catalogue = post
    ? ((await db.from("products").select("id, name, slug, categories(name)").eq("is_active", true).order("is_featured", { ascending: false }).order("name").limit(300)).data ?? [])
    : [];
  const refs = new Map(catalogue.map((p, i) => [`P${i + 1}`, p]));
  const catalogueText = catalogue.length
    ? `Matériel du catalogue (référence | nom | catégorie) :\n${catalogue.map((p, i) => `P${i + 1} | ${p.name} | ${(p.categories as { name?: string } | null)?.name ?? ""}`).join("\n")}`
    : "Matériel du catalogue : aucun produit disponible, ne cite aucun produit et laisse products vide.";

  const request = post
    ? [title && `Titre voulu pour l'article : « ${title} ».`, `Sujet et attentes de l'administrateur pour l'article : ${prompt}`, catalogueText].filter(Boolean).join("\n\n")
    : [title && `Titre voulu pour la page : « ${title} ».`, `Ce que l'administrateur veut sur cette page : ${prompt}`].filter(Boolean).join("\n");
  const answer = await askModel(post ? POST_SYSTEM : PAGE_SYSTEM, request, 8000, 120000);
  if (!answer.ok) return answer;

  const page = parsePage(answer.content);
  const sanitize = (b: Record<string, unknown>) => ({
    ...b,
    id: crypto.randomUUID().slice(0, 8), anchor: "", hidden: false,
    image: null, images: [], video: null, media_mode: "image", product_ids: [],
    ...(b.type === "products" ? { source: "featured" } : {}),
  });
  // An article is one formatted text block (product links resolved), then the catalogue products it cites.
  let raw: Record<string, unknown>[];
  if (post) {
    const body = page.body.replace(/\[([^\]]+)\]\((P\d+)\)/g, (_, name: string, ref: string) => {
      const product = refs.get(ref);
      return product ? `[${name}](/produits/${product.slug})` : name;
    });
    const productIds = [...new Set(page.products.map((ref) => refs.get(ref)?.id).filter((id): id is string => !!id))].slice(0, 8);
    raw = body.length >= 800 ? [{ ...sanitize({ type: "text", variant: "classic" }), body: body.slice(0, 10_000) }] : [];
    if (raw.length && productIds.length) {
      raw.push({ ...sanitize({ type: "products" }), variant: productIds.length > 4 ? "carousel" : "grid", title: "Le matériel de cet article", source: "manual", product_ids: productIds, limit: productIds.length, link_label: "Tout le catalogue", link_href: "/catalogue" });
    }
  } else {
    raw = page.blocks.filter((b) => PAGE_TYPES.includes(String(b.type) as (typeof PAGE_TYPES)[number])).slice(0, 10).map(sanitize);
  }
  const blocks = raw
    .map((b) => blockSchema.safeParse(b))
    .filter((r) => r.success)
    .map((r) => r.data);
  const what = post ? "un article" : "une page";
  if (blocks.length < (post ? 1 : 2)) return { ok: false, error: `L'IA n'a pas produit ${what} exploitable. Reformulez la demande ou changez de modèle.` };

  const content = contentSchema.safeParse({
    title: title || page.title || (post ? "Nouvel article" : "Nouvelle page"),
    seo_title: page.seo_title.slice(0, 70),
    description: page.description.slice(0, 300),
    focus_keyword: "", image: null,
    excerpt: post ? page.excerpt.slice(0, 500) : "",
    blocks,
  });
  if (!content.success) return { ok: false, error: `L'IA a produit ${what} incomplet. Réessayez.` };

  const wantsCover = post && cover;
  const coverImage = wantsCover ? await generateCover(db, session.user.id, page.cover_prompt || content.data.title, page.cover_alt || content.data.title) : null;
  const draft = { ...content.data, image: coverImage?.image ?? null };

  const created = await createPage(kind, draft.title);
  if (!created.ok) return created;
  const { error } = await db.from("pages").update({ draft, ...(post ? { category_id: categoryId } : {}) }).eq("id", created.data.id);
  if (error) return fail(error);
  revalidatePath(post ? "/admin/blog" : "/admin/pages");
  const costUsd = answer.cost === null && !coverImage?.cost ? null : (answer.cost ?? 0) + (coverImage?.cost ?? 0);
  return {
    ok: true,
    data: { id: created.data.id, blocks: blocks.length, costUsd },
    message: !post ? `Page générée : ${blocks.length} sections, à relire avant publication.`
      : wantsCover && !coverImage ? "Article généré sans image de couverture (génération d'image impossible), à relire avant publication."
      : "Article généré, à relire avant publication.",
  };
}

/** Title, SEO fields and blocks of the model's page answer; empty values when it is not usable JSON. */
function parsePage(content: string | null | undefined) {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  try {
    const json = JSON.parse((content ?? "").replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")) as Record<string, unknown>;
    const products = Array.isArray(json.products) ? json.products.filter((p): p is string => typeof p === "string") : [];
    return { title: text(json.title).slice(0, 160), seo_title: text(json.seo_title), description: text(json.description), excerpt: text(json.excerpt), body: text(json.body), products, cover_prompt: text(json.cover_prompt).slice(0, 1000), cover_alt: text(json.cover_alt).slice(0, 200), blocks: parseBlocks(content) };
  } catch {
    return { title: "", seo_title: "", description: "", excerpt: "", body: "", products: [] as string[], cover_prompt: "", cover_alt: "", blocks: [] };
  }
}

const modelSchema = z.string().trim().min(3).max(160).regex(/^[a-zA-Z0-9._:/-]+$/, "Identifiant de modèle OpenRouter invalide.");

/** Saves the block generator's model and, when sent, the article cover image model (Admin › Intelligence artificielle). */
export async function saveCmsAiModel(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = modelSchema.safeParse(formData.get("model_id"));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Modèle invalide." };
  const rawImage = formData.get("image_model_id");
  const image = rawImage ? modelSchema.safeParse(rawImage) : null;
  if (image && !image.success) return { ok: false, error: image.error.issues[0]?.message ?? "Modèle d'image invalide." };
  const db = await createClient();
  const { error } = await db.from("company_settings").update({ cms_ai_model: parsed.data, ...(image ? { cms_ai_image_model: image.data } : {}) }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/admin/ia");
  return { ok: true, data: undefined, message: image ? "Modèles de génération enregistrés." : "Modèle de génération des blocs enregistré." };
}

/** The block generator's model, else the SEO model (also covers the cms_ai_model migration not applied yet). */
async function blockModel(): Promise<string | null> {
  const db = await createClient();
  const { data: company } = await db.from("company_settings").select("cms_ai_model").eq("id", 1).maybeSingle();
  if (company?.cms_ai_model) return company.cms_ai_model;
  const { data: seo } = await db.from("seo_settings").select("openrouter_model").eq("id", 1).maybeSingle();
  return seo?.openrouter_model ?? null;
}

/** Extracts the blocks array from the model answer, tolerating a stray ```json fence. */
function parseBlocks(content: string | null | undefined): Record<string, unknown>[] {
  if (!content) return [];
  try {
    const json = JSON.parse(content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")) as { blocks?: unknown };
    return Array.isArray(json.blocks) ? json.blocks.filter((b): b is Record<string, unknown> => !!b && typeof b === "object") : [];
  } catch {
    return [];
  }
}
