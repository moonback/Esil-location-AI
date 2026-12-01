"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, invalid, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { validateImage } from "@/lib/uploads";
import { sanitizeProductHtml } from "@/lib/sanitize-html";
import { categorySchema, productSchema, splitKeywords } from "@/lib/validation";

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

export async function deleteProductImage(imageId: string): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(imageId).success) return { ok: false, error: "Image invalide." };
  const { data: image, error } = await db.from("product_images").delete().eq("id", imageId).select("storage_path").single();
  if (error) return fail(error);
  if (image.storage_path) await db.storage.from("catalog").remove([image.storage_path]);
  refreshCatalog();
  return { ok: true, data: undefined, message: "Image supprimée" };
}

export async function moveProductImage(imageId: string, direction: "up" | "down"): Promise<ActionResult> {
  const db = await adminDb();
  if (!uuid.safeParse(imageId).success) return { ok: false, error: "Image invalide." };
  const { data: image } = await db.from("product_images").select("product_id").eq("id", imageId).single();
  if (!image) return { ok: false, error: "Image introuvable." };
  const { data: list } = await db.from("product_images").select("id").eq("product_id", image.product_id).order("sort_order").order("created_at");
  const items = list ?? [];
  const index = items.findIndex((i) => i.id === imageId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= items.length) return { ok: true, data: undefined };
  [items[index], items[target]] = [items[target], items[index]];
  for (const [i, item] of items.entries()) {
    const { error } = await db.from("product_images").update({ sort_order: i }).eq("id", item.id);
    if (error) return fail(error);
  }
  refreshCatalog();
  return { ok: true, data: undefined };
}
