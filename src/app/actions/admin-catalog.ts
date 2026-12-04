"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, invalid, toUserMessage, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { REQUIRED_HEADERS, categoryName, mapRow, parseCsv } from "@/lib/products/csv-import";
import { isPublicHttpsUrl, sniffImageType, validateImage } from "@/lib/uploads";
import { sanitizeProductHtml } from "@/lib/sanitize-html";
import { categorySchema, productSchema, splitKeywords } from "@/lib/validation";
import { categoryTree } from "@/lib/categories";
import { adjustPrice, bulkIdsSchema, categoryBulkSchema, fitsUnder, isInsideSelection, productBulkSchema } from "@/lib/products/bulk";

const MAX_IMAGE = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
const uuid = z.uuid();

async function adminDb() {
  await requireAdmin();
  return createClient();
}

function refreshCatalog() {
  revalidatePath("/", "layout");
}

// ------------------------------------------------------------------ categories
export async function saveCategory(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  const db = await adminDb();
  if (id && !uuid.safeParse(id).success) return { ok: false, error: "Catégorie invalide." };
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  if (id && v.parent_id === id) return { ok: false, error: "Une catégorie ne peut pas être sa propre parente.", fieldErrors: { parent_id: "Choisissez une autre catégorie parente." } };
  const values = {
    ...v,
    description: v.description || null,
    intro: v.intro || null,
    seo_title: v.seo_title || null,
    seo_description: v.seo_description || null,
    seo_focus_keyword: v.seo_focus_keyword || null,
    parent_id: v.parent_id || null,
  };
  const { data, error } = id
    ? await db.from("categories").update(values).eq("id", id).select("id").single()
    : await db.from("categories").insert(values).select("id").single();
  if (error) return fail(error);
  refreshCatalog();
  return { ok: true, data, message: "Catégorie enregistrée" };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Catégorie invalide." };
  const { count: children } = await db.from("categories").select("id", { count: "exact", head: true }).eq("parent_id", id);
  if (children) return { ok: false, error: `Cette catégorie contient ${children} sous-catégorie(s) : déplacez-les ou supprimez-les d'abord.` };
  const { count } = await db.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (count) return { ok: false, error: `Cette catégorie contient ${count} produit(s) : déplacez-les ou désactivez la catégorie.` };
  const { error } = await db.from("categories").delete().eq("id", id);
  if (error) return fail(error);
  refreshCatalog();
  return { ok: true, data: undefined, message: "Catégorie supprimée" };
}

/** Swaps a category with its neighbour among its siblings (same parent) and renumbers them (10, 20, 30…). */
export async function moveCategory(id: string, direction: "up" | "down"): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Catégorie invalide." };
  const { data: self } = await db.from("categories").select("parent_id").eq("id", id).single();
  if (!self) return { ok: false, error: "Catégorie introuvable." };
  const siblings = db.from("categories").select("id");
  const { data: list, error } = await (self.parent_id ? siblings.eq("parent_id", self.parent_id) : siblings.is("parent_id", null)).order("sort_order").order("name");
  if (error) return fail(error);
  const index = list.findIndex((c) => c.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= list.length) return { ok: true, data: undefined };
  [list[index], list[target]] = [list[target], list[index]];
  for (const [i, c] of list.entries()) {
    const { error: e } = await db.from("categories").update({ sort_order: (i + 1) * 10 }).eq("id", c.id);
    if (e) return fail(e);
  }
  refreshCatalog();
  return { ok: true, data: undefined };
}

export async function uploadCategoryImage(id: string, formData: FormData): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Catégorie invalide." };
  const checked = await validateImage(formData.get("file"), [...IMAGE_TYPES], MAX_IMAGE);
  if (!checked.ok) return checked;
  const path = `categories/${id}/${crypto.randomUUID()}.${checked.image.ext}`;
  const { error: upErr } = await db.storage.from("catalog").upload(path, checked.image.bytes, { contentType: checked.image.type });
  if (upErr) return { ok: false, error: `Envoi impossible : ${upErr.message}` };
  const url = db.storage.from("catalog").getPublicUrl(path).data.publicUrl;
  const { error } = await db.from("categories").update({ image_url: url }).eq("id", id);
  if (error) return fail(error);
  refreshCatalog();
  return { ok: true, data: undefined, message: "Image enregistrée" };
}

// ------------------------------------------------------------------ products
export async function saveProduct(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  const db = await adminDb();
  if (id && !uuid.safeParse(id).success) return { ok: false, error: "Produit invalide." };
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const values = { ...v, short_description: v.short_description || null, description: sanitizeProductHtml(v.description) || null, seo_title: v.seo_title || null, seo_description: v.seo_description || null, seo_focus_keyword: v.seo_focus_keyword || null, seo_keywords: splitKeywords(v.seo_keywords) };
  const { data, error } = id
    ? await db.from("products").update(values).eq("id", id).select("id").single()
    : await db.from("products").insert(values).select("id").single();
  if (error) return fail(error);
  refreshCatalog();
  return { ok: true, data, message: id ? "Produit enregistré" : "Produit créé" };
}

export async function setProductActive(id: string, active: boolean): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Produit invalide." };
  const { error } = await db.from("products").update({ is_active: active === true }).eq("id", id);
  if (error) return fail(error);
  refreshCatalog();
  return { ok: true, data: undefined, message: active ? "Produit activé" : "Produit désactivé" };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Produit invalide." };
  const { data: images } = await db.from("product_images").select("storage_path").eq("product_id", id);
  // Rentals reference products with ON DELETE RESTRICT: the database refuses if the product was rented.
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) return fail(error);
  const paths = (images ?? []).map((i) => i.storage_path).filter((p): p is string => !!p);
  if (paths.length) await db.storage.from("catalog").remove(paths);
  refreshCatalog();
  return { ok: true, data: undefined, message: "Produit supprimé" };
}

export async function uploadProductImages(productId: string, formData: FormData): Promise<ActionResult<{ uploaded: number }>> {
  const db = await adminDb();
  if (!uuid.safeParse(productId).success) return { ok: false, error: "Produit invalide." };
  const files = formData.getAll("files").slice(0, 10);
  if (files.length === 0) return { ok: false, error: "Choisissez au moins une image." };
  const { data: last } = await db.from("product_images").select("sort_order").eq("product_id", productId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  let order = (last?.sort_order ?? -1) + 1;
  const errors: string[] = [];
  let uploaded = 0;
  for (const file of files) {
    const checked = await validateImage(file, [...IMAGE_TYPES], MAX_IMAGE);
    if (!checked.ok) {
      errors.push(checked.error);
      continue;
    }
    const path = `products/${productId}/${crypto.randomUUID()}.${checked.image.ext}`;
    const { error: upErr } = await db.storage.from("catalog").upload(path, checked.image.bytes, { contentType: checked.image.type });
    if (upErr) {
      errors.push(upErr.message);
      continue;
    }
    const url = db.storage.from("catalog").getPublicUrl(path).data.publicUrl;
    const { error } = await db.from("product_images").insert({ product_id: productId, url, storage_path: path, sort_order: order++ });
    if (error) {
      await db.storage.from("catalog").remove([path]);
      errors.push(error.message);
      continue;
    }
    uploaded++;
  }
  refreshCatalog();
  if (errors.length) return { ok: false, error: `${uploaded} image(s) ajoutée(s). ${errors.join(" ")}` };
  return { ok: true, data: { uploaded }, message: `${uploaded} image(s) ajoutée(s)` };
}

// ------------------------------------------------------------------ web image search (Serper.dev / Google Images)
export type WebImage = { imageUrl: string; thumbnailUrl: string; title: string; domain: string; width: number; height: number };

export async function searchProductImages(query: unknown): Promise<ActionResult<WebImage[]>> {
  await requireAdmin();
  const q = z.string().trim().min(2).max(200).safeParse(query);
  if (!q.success) return { ok: false, error: "Saisissez au moins 2 caractères." };
  const key = process.env.SERPER_API_KEY;
  if (!key) return { ok: false, error: "Recherche indisponible : ajoutez SERPER_API_KEY dans la configuration du serveur." };
  try {
    const res = await fetch("https://google.serper.dev/images", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({ q: q.data, gl: "fr", hl: "fr", num: 40 }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: `Le service de recherche a répondu ${res.status}.` };
    const json = (await res.json()) as { images?: Partial<{ imageUrl: string; thumbnailUrl: string; title: string; domain: string; imageWidth: number; imageHeight: number }>[] };
    const images = (json.images ?? [])
      .filter((i) => i.imageUrl?.startsWith("https://") && i.thumbnailUrl)
      .map((i) => ({ imageUrl: i.imageUrl!, thumbnailUrl: i.thumbnailUrl!, title: i.title ?? "", domain: i.domain ?? "", width: i.imageWidth ?? 0, height: i.imageHeight ?? 0 }));
    return { ok: true, data: images };
  } catch {
    return { ok: false, error: "La recherche a échoué. Réessayez." };
  }
}

export async function importProductImagesFromUrls(productId: string, urls: unknown): Promise<ActionResult<{ uploaded: number }>> {
  await requireAdmin();
  const parsed = z.array(z.string().url().max(2000)).min(1).max(10).safeParse(urls);
  if (!parsed.success) return { ok: false, error: "Sélectionnez entre 1 et 10 images." };
  const data = new FormData();
  const errors: string[] = [];
  for (const [i, url] of parsed.data.entries()) {
    if (!isPublicHttpsUrl(url)) {
      errors.push(`Image ${i + 1} : adresse refusée.`);
      continue;
    }
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
        // Many image CDNs answer 403 to Node's default user agent.
        headers: { Accept: "image/avif,image/webp,image/png,image/jpeg", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" },
        cache: "no-store",
      });
      if (!res.ok || !isPublicHttpsUrl(res.url)) throw new Error(); // res.url = final hop after redirects
      if (Number(res.headers.get("content-length") ?? 0) > MAX_IMAGE) {
        errors.push(`Image ${i + 1} : dépasse 5 Mo.`);
        continue;
      }
      // validateImage (via uploadProductImages) re-checks the size and sniffs the real format.
      data.append("files", new File([await res.arrayBuffer()], `web-${i + 1}`));
    } catch {
      errors.push(`Image ${i + 1} : téléchargement impossible (le site bloque peut-être la copie).`);
    }
  }
  if (!data.has("files")) return { ok: false, error: errors.join(" ") || "Aucune image récupérée." };
  const result = await uploadProductImages(productId, data);
  if (!errors.length) return result;
  const uploaded = result.ok ? result.data.uploaded : 0;
  return { ok: false, error: [result.ok ? `${uploaded} image(s) ajoutée(s).` : result.error, ...errors].join(" ") };
}

export async function deleteProductImage(imageId: string): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(imageId).success) return { ok: false, error: "Image invalide." };
  const { data: image, error } = await db.from("product_images").delete().eq("id", imageId).select("storage_path").single();
  if (error) return fail(error);
  if (image.storage_path) await db.storage.from("catalog").remove([image.storage_path]);
  refreshCatalog();
  return { ok: true, data: undefined, message: "Image supprimée" };
}

// ------------------------------------------------------------------ bulk edits
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export async function bulkUpdateProducts(ids: unknown, change: unknown): Promise<ActionResult> {
  const db = await adminDb();
  const parsedIds = bulkIdsSchema.safeParse(ids);
  if (!parsedIds.success) return { ok: false, error: parsedIds.error.issues[0]?.message ?? "Sélection invalide." };
  const parsed = productBulkSchema.safeParse(change);
  if (!parsed.success) return { ok: false, error: "Modification invalide." };
  const c = parsed.data;
  const list = parsedIds.data;

  if (c.kind === "price") {
    const { data: rows, error } = await db.from("products").select("id, daily_price_cents").in("id", list);
    if (error) return fail(error);
    let updated = 0;
    for (const row of rows) {
      const price = adjustPrice(row.daily_price_cents, c);
      if (price === row.daily_price_cents) continue;
      const { error: e } = await db.from("products").update({ daily_price_cents: price }).eq("id", row.id);
      if (e) return { ok: false, error: `${plural(updated, "prix modifié", "prix modifiés")} avant l'erreur : ${toUserMessage(e)}` };
      updated++;
    }
    refreshCatalog();
    return { ok: true, data: undefined, message: `${plural(updated, "prix modifié", "prix modifiés")} sur ${rows.length}` };
  }

  const values = c.kind === "category" ? { category_id: c.categoryId } : c.kind === "active" ? { is_active: c.value } : { is_featured: c.value };
  const { data, error } = await db.from("products").update(values).in("id", list).select("id");
  if (error) return fail(error);
  refreshCatalog();
  return { ok: true, data: undefined, message: plural(data.length, "produit modifié", "produits modifiés") };
}

/** Deletes the selected products (photos included); products already rented are kept and deactivated, as in deleteCatalog. */
export async function bulkDeleteProducts(ids: unknown): Promise<ActionResult> {
  const db = await adminDb();
  const parsedIds = bulkIdsSchema.safeParse(ids);
  if (!parsedIds.success) return { ok: false, error: parsedIds.error.issues[0]?.message ?? "Sélection invalide." };
  const list = parsedIds.data;
  const [rented, images] = await Promise.all([
    db.from("rental_items").select("product_id").in("product_id", list),
    db.from("product_images").select("product_id, storage_path").in("product_id", list),
  ]);
  if (rented.error) return fail(rented.error);
  if (images.error) return fail(images.error);
  const kept = new Set(rented.data.map((r) => r.product_id));
  const toDelete = list.filter((id) => !kept.has(id));

  let deleted = 0;
  if (toDelete.length) {
    const { data, error } = await db.from("products").delete().in("id", toDelete).select("id");
    if (error) return fail(error);
    deleted = data.length;
    const done = new Set(data.map((p) => p.id));
    const paths = images.data.filter((i) => done.has(i.product_id) && i.storage_path).map((i) => i.storage_path as string);
    for (let i = 0; i < paths.length; i += 100) await db.storage.from("catalog").remove(paths.slice(i, i + 100));
  }
  if (kept.size) {
    const { error } = await db.from("products").update({ is_active: false }).in("id", [...kept]);
    if (error) return fail(error);
  }
  refreshCatalog();
  const keptMsg = kept.size ? ` ${plural(kept.size, "produit déjà loué conservé et désactivé", "produits déjà loués conservés et désactivés")}.` : "";
  return { ok: true, data: undefined, message: `${plural(deleted, "produit supprimé", "produits supprimés")}.${keptMsg}` };
}

export async function bulkUpdateCategories(ids: unknown, change: unknown): Promise<ActionResult> {
  const db = await adminDb();
  const parsedIds = bulkIdsSchema.safeParse(ids);
  if (!parsedIds.success) return { ok: false, error: parsedIds.error.issues[0]?.message ?? "Sélection invalide." };
  const parsed = categoryBulkSchema.safeParse(change);
  if (!parsed.success) return { ok: false, error: "Modification invalide." };
  const c = parsed.data;
  const list = parsedIds.data;

  if (c.kind === "active") {
    const { data, error } = await db.from("categories").update({ is_active: c.value }).in("id", list).select("id");
    if (error) return fail(error);
    refreshCatalog();
    return { ok: true, data: undefined, message: plural(data.length, "catégorie modifiée", "catégories modifiées") };
  }

  const { data: all, error } = await db.from("categories").select("id, name, slug, parent_id, sort_order");
  if (error) return fail(error);
  if (c.parentId && !all.some((x) => x.id === c.parentId)) return { ok: false, error: "Catégorie parente introuvable." };
  if (c.parentId && isInsideSelection(all, list, c.parentId)) return { ok: false, error: "La catégorie parente ne peut pas faire partie de la sélection ni de ses sous-catégories." };
  // Row by row so one category that cannot move (too deep) does not block the others.
  let moved = 0;
  const errors: string[] = [];
  for (const id of list) {
    const name = all.find((x) => x.id === id)?.name ?? "Catégorie";
    if (!fitsUnder(all, id, c.parentId)) { errors.push(`${name} : ${toUserMessage({ message: "CATEGORY_TOO_DEEP" })}`); continue; }
    const { error: e } = await db.from("categories").update({ parent_id: c.parentId }).eq("id", id);
    if (e) errors.push(`${name} : ${toUserMessage(e)}`);
    else moved++;
  }
  if (moved) refreshCatalog();
  if (errors.length) return { ok: false, error: `${plural(moved, "catégorie déplacée", "catégories déplacées")}. ${errors.join(" ")}` };
  return { ok: true, data: undefined, message: plural(moved, "catégorie déplacée", "catégories déplacées") };
}

/**
 * Deletes the selected categories. One whose subtree holds an unselected category is kept. Products of the deleted
 * categories are moved to `reassignTo` first; without a destination, the deletion is refused if they hold any.
 */
export async function bulkDeleteCategories(ids: unknown, reassignTo: unknown): Promise<ActionResult> {
  const db = await adminDb();
  const parsedIds = bulkIdsSchema.safeParse(ids);
  if (!parsedIds.success) return { ok: false, error: parsedIds.error.issues[0]?.message ?? "Sélection invalide." };
  const target = reassignTo === null || reassignTo === "" ? null : uuid.safeParse(reassignTo);
  if (target && !target.success) return { ok: false, error: "Catégorie de destination invalide." };
  const list = parsedIds.data;

  const { data: all, error } = await db.from("categories").select("id, name, slug, parent_id, sort_order");
  if (error) return fail(error);
  if (target && !all.some((x) => x.id === target.data)) return { ok: false, error: "Catégorie de destination introuvable." };
  if (target && isInsideSelection(all, list, target.data)) return { ok: false, error: "La catégorie de destination ne peut pas être supprimée en même temps." };

  const tree = categoryTree(all);
  const selected = new Set(list);
  const deletable = list.filter((id) => tree.descendantIds(id).every((d) => selected.has(d)));
  const kept = list.length - deletable.length;
  if (!deletable.length) return { ok: false, error: "Chaque catégorie sélectionnée contient des sous-catégories non sélectionnées : sélectionnez-les aussi ou déplacez-les." };

  const { count, error: countError } = await db.from("products").select("id", { count: "exact", head: true }).in("category_id", deletable);
  if (countError) return fail(countError);
  if (count && !target) return { ok: false, error: `${plural(count, "produit est rattaché", "produits sont rattachés")} à ces catégories : choisissez une catégorie de destination.` };
  if (count && target) {
    const { error: e } = await db.from("products").update({ category_id: target.data }).in("category_id", deletable);
    if (e) return fail(e);
  }

  // Deepest first: parent_id is ON DELETE RESTRICT.
  const level = (id: string) => tree.ancestors(id).length;
  for (let depth = 3; depth >= 1; depth--) {
    const batch = deletable.filter((id) => level(id) === depth);
    if (!batch.length) continue;
    const { error: e } = await db.from("categories").delete().in("id", batch);
    if (e) return fail(e);
  }
  refreshCatalog();
  const movedMsg = count ? ` ${plural(count, "produit déplacé", "produits déplacés")}.` : "";
  const keptMsg = kept ? ` ${plural(kept, "catégorie conservée", "catégories conservées")} (sous-catégories non sélectionnées).` : "";
  return { ok: true, data: undefined, message: `${plural(deletable.length, "catégorie supprimée", "catégories supprimées")}.${movedMsg}${keptMsg}` };
}

// ------------------------------------------------------------------ catalogue wipe
const WIPE_CONFIRMATION = "SUPPRIMER"; // also typed in src/components/admin/wipe-button.tsx ("use server" files export only functions)

/**
 * Deletes every product (photos included) and every category. Products already rented are kept and deactivated:
 * rental_items references them ON DELETE RESTRICT, so the rental history stays intact; their categories are kept too.
 */
export async function deleteCatalog(confirmation: string): Promise<ActionResult<{ products: number; categories: number; kept: number }>> {
  const db = await adminDb();
  if (confirmation !== WIPE_CONFIRMATION) return { ok: false, error: `Tapez ${WIPE_CONFIRMATION} pour confirmer.` };
  const [rented, images] = await Promise.all([db.from("rental_items").select("product_id"), db.from("product_images").select("product_id, storage_path")]);
  if (rented.error) return fail(rented.error);
  if (images.error) return fail(images.error);
  const keptIds = [...new Set(rented.data.map((r) => r.product_id))];

  let query = db.from("products").delete();
  query = keptIds.length ? query.not("id", "in", `(${keptIds.join(",")})`) : query.not("id", "is", null);
  const { data: deleted, error } = await query.select("id");
  if (error) return fail(error);
  if (keptIds.length) {
    const { error: e } = await db.from("products").update({ is_active: false }).in("id", keptIds);
    if (e) return fail(e);
  }
  const deletedIds = new Set(deleted.map((p) => p.id));
  const paths = images.data.filter((i) => deletedIds.has(i.product_id) && i.storage_path).map((i) => i.storage_path as string);
  for (let i = 0; i < paths.length; i += 100) await db.storage.from("catalog").remove(paths.slice(i, i + 100));

  // Categories go leaves first (parent_id is ON DELETE RESTRICT); those still holding kept products or children stay.
  let categories = 0;
  for (let pass = 0; pass < 4; pass++) {
    const [all, used] = await Promise.all([db.from("categories").select("id, parent_id"), db.from("products").select("category_id")]);
    if (all.error) return fail(all.error);
    if (used.error) return fail(used.error);
    const busy = new Set([...all.data.map((c) => c.parent_id), ...used.data.map((p) => p.category_id)]);
    const leaves = all.data.filter((c) => !busy.has(c.id)).map((c) => c.id);
    if (!leaves.length) break;
    const { error: e } = await db.from("categories").delete().in("id", leaves);
    if (e) return fail(e);
    categories += leaves.length;
  }

  refreshCatalog();
  const kept = keptIds.length ? ` ${keptIds.length} produit(s) déjà loué(s) conservé(s) et désactivé(s).` : "";
  return { ok: true, data: { products: deleted.length, categories, kept: keptIds.length }, message: `${deleted.length} produit(s) et ${categories} catégorie(s) supprimé(s).${kept}` };
}

// ------------------------------------------------------------------ CSV import
export type CsvImportReport = { created: number; updated: number; categoriesCreated: number; imagesAdded: number; errors: string[] };

const MAX_CSV = 5 * 1024 * 1024;
const MAX_ROWS = 2000;
const IMAGE_BUDGET_MS = 240_000; // stays under the page's maxDuration (300 s)
const csvProductSchema = productSchema.omit({ short_description: true, is_featured: true, degressive_pricing: true });

/** Downloads a product photo from the old site. shortcut: hostnames are not resolved, so a public name pointing at a private IP is not blocked; admin-only input. */
async function downloadImage(src: string) {
  const url = new URL(src);
  if (url.protocol !== "https:" || url.hostname === "localhost" || /^[\d.]+$|:/.test(url.hostname)) throw new Error("adresse refusée");
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_IMAGE) throw new Error("plus de 5 Mo");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_IMAGE) throw new Error("plus de 5 Mo");
  const type = sniffImageType(bytes);
  if (!type) throw new Error("format non pris en charge");
  return { bytes, type, ext: type.split("/")[1] === "jpeg" ? "jpg" : type.split("/")[1] };
}

/**
 * Imports the product CSV export: products are matched on their CSV ID (external_ref "csv:<ID>") then on slug,
 * missing categories are created from their slugs, and photos are copied only to products that have none.
 */
export async function importProductsCsv(formData: FormData): Promise<ActionResult<CsvImportReport>> {
  const db = await adminDb();
  const file = formData.get("file");
  const withImages = formData.get("images") === "on";
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choisissez un fichier CSV." };
  if (file.size > MAX_CSV) return { ok: false, error: "Le fichier dépasse 5 Mo." };
  const rows = parseCsv(await file.text());
  if (!rows.length) return { ok: false, error: "Le fichier ne contient aucun produit." };
  const missing = REQUIRED_HEADERS.filter((h) => !(h in rows[0]));
  if (missing.length) return { ok: false, error: `Colonnes manquantes : ${missing.join(", ")}. Utilisez le format de l'export produits.` };
  if (rows.length > MAX_ROWS) return { ok: false, error: `${MAX_ROWS} produits maximum par fichier.` };

  const [categoriesRes, productsRes] = await Promise.all([
    db.from("categories").select("id, slug, sort_order"),
    db.from("products").select("id, slug, external_ref, stock_quantity, product_images(count)"),
  ]);
  if (categoriesRes.error) return fail(categoriesRes.error);
  if (productsRes.error) return fail(productsRes.error);
  const categoryBySlug = new Map(categoriesRes.data.map((c) => [c.slug, c.id]));
  let nextOrder = Math.max(0, ...categoriesRes.data.map((c) => c.sort_order)) + 10;
  const products = productsRes.data;
  const report: CsvImportReport = { created: 0, updated: 0, categoriesCreated: 0, imagesAdded: 0, errors: [] };
  const imageJobs: { productId: string; name: string; urls: string[] }[] = [];

  for (const [index, row] of rows.entries()) {
    const p = mapRow(row, index);
    const label = `Ligne ${p.line}${p.name ? ` (${p.name})` : ""}`;
    if (!p.categorySlugs.length) { report.errors.push(`${label} : catégorie manquante.`); continue; }
    if (p.daily_price_cents === null) { report.errors.push(`${label} : prix TTC invalide.`); continue; }

    // Category path given as slugs (three levels max): existing slugs are reused, missing levels are created under their parent.
    let categoryId: string | null = null;
    for (const slug of p.categorySlugs.slice(0, 3)) {
      let id: string | undefined = categoryBySlug.get(slug);
      if (!id) {
        const { data, error }: { data: { id: string } | null; error: { message: string; code?: string } | null } = await db
          .from("categories").insert({ name: categoryName(slug), slug, parent_id: categoryId, sort_order: nextOrder }).select("id").single();
        if (error || !data) { report.errors.push(`${label} : catégorie « ${slug} » — ${toUserMessage(error)}`); categoryId = null; break; }
        id = data.id;
        nextOrder += 10;
        categoryBySlug.set(slug, id);
        report.categoriesCreated++;
      }
      categoryId = id;
    }
    if (!categoryId) continue;

    const current = (p.externalRef && products.find((x) => x.external_ref === p.externalRef)) || products.find((x) => x.slug === p.slug);
    const slugTaken = products.some((x) => x.slug === p.slug && x.id !== current?.id);
    const parsed = csvProductSchema.safeParse({
      category_id: categoryId,
      name: p.name,
      slug: current && slugTaken ? current.slug : p.slug,
      description: p.description,
      seo_title: p.seo_title,
      seo_description: p.seo_description,
      seo_focus_keyword: "",
      seo_keywords: p.seo_keywords,
      features: p.features,
      daily_price_cents: p.daily_price_cents,
      // A zero stock in the file means "not tracked": keep the current quantity, one unit for a new product.
      stock_quantity: p.stock ?? current?.stock_quantity ?? 1,
      is_active: p.is_active,
    });
    if (!parsed.success) { report.errors.push(`${label} : ${parsed.error.issues[0]?.message ?? "données invalides"}`); continue; }
    const v = parsed.data;
    const description = sanitizeProductHtml(v.description) || null;
    if (description && description.length > 5000) { report.errors.push(`${label} : description trop longue (5 000 caractères maximum).`); continue; }
    const values = { ...v, description, seo_title: v.seo_title || null, seo_description: v.seo_description || null, seo_focus_keyword: null, seo_keywords: splitKeywords(v.seo_keywords) };

    let productId: string;
    if (current) {
      // A product matched by slug keeps its external_ref (e.g. "woo:178") so the WooCommerce import still finds it.
      const { error } = await db.from("products").update(current.external_ref ? values : { ...values, external_ref: p.externalRef }).eq("id", current.id);
      if (error) { report.errors.push(`${label} : ${toUserMessage(error)}`); continue; }
      productId = current.id;
      current.slug = values.slug;
      report.updated++;
    } else {
      const { data, error } = await db.from("products").insert({ ...values, external_ref: p.externalRef }).select("id").single();
      if (error) { report.errors.push(`${label} : ${toUserMessage(error)}`); continue; }
      productId = data.id;
      products.push({ id: productId, slug: values.slug, external_ref: p.externalRef, stock_quantity: values.stock_quantity, product_images: [{ count: 0 }] });
      report.created++;
    }
    const hasImages = (current?.product_images?.[0]?.count ?? 0) > 0;
    if (withImages && p.images.length && !hasImages) imageJobs.push({ productId, name: p.name, urls: p.images.slice(0, 10) });
  }

  // Photos: a few products at a time, within a time budget so a large file returns a report instead of timing out.
  const started = Date.now();
  let skipped = 0;
  const worker = async () => {
    for (let job = imageJobs.shift(); job; job = imageJobs.shift()) {
      if (Date.now() - started > IMAGE_BUDGET_MS) { skipped++; continue; }
      for (const [order, src] of job.urls.entries()) {
        try {
          const image = await downloadImage(src);
          const path = `products/${job.productId}/${crypto.randomUUID()}.${image.ext}`;
          const { error: upErr } = await db.storage.from("catalog").upload(path, image.bytes, { contentType: image.type });
          if (upErr) throw new Error(upErr.message);
          const url = db.storage.from("catalog").getPublicUrl(path).data.publicUrl;
          const { error } = await db.from("product_images").insert({ product_id: job.productId, url, storage_path: path, alt: job.name.slice(0, 200), sort_order: order });
          if (error) {
            await db.storage.from("catalog").remove([path]);
            throw new Error(error.message);
          }
          report.imagesAdded++;
        } catch (e) {
          report.errors.push(`${job.name} — image ${src} : ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  if (skipped) report.errors.push(`${skipped} produit(s) sans images faute de temps : relancez l'import du même fichier pour les compléter.`);

  refreshCatalog();
  const message = `${report.created} créé(s), ${report.updated} mis à jour, ${report.categoriesCreated} catégorie(s) créée(s), ${report.imagesAdded} image(s) ajoutée(s)`;
  return { ok: true, data: report, message };
}

export async function moveProductImage(imageId: string, direction: "up" | "down" | "first"): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(imageId).success) return { ok: false, error: "Image invalide." };
  const { data: image } = await db.from("product_images").select("product_id").eq("id", imageId).single();
  if (!image) return { ok: false, error: "Image introuvable." };
  const { data: list } = await db.from("product_images").select("id").eq("product_id", image.product_id).order("sort_order").order("created_at");
  const items = list ?? [];
  const index = items.findIndex((i) => i.id === imageId);
  if (index < 0) return { ok: false, error: "Image introuvable." };
  if (direction === "first") {
    if (index === 0) return { ok: true, data: undefined };
    items.unshift(...items.splice(index, 1));
  } else {
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return { ok: true, data: undefined };
    [items[index], items[target]] = [items[target], items[index]];
  }
  for (const [i, item] of items.entries()) {
    const { error } = await db.from("product_images").update({ sort_order: i }).eq("id", item.id);
    if (error) return fail(error);
  }
  refreshCatalog();
  return { ok: true, data: undefined };
}
