import "server-only";
import { cache } from "react";
import { categoryTree } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type CatalogProduct = Tables<"products"> & {
  product_images: Tables<"product_images">[];
  categories: { name: string; slug: string } | null;
};

const PRODUCT_SELECT = "*, product_images(*), categories!inner(name, slug, is_active)";
export const PAGE_SIZE = 12;

export type CatalogSort = "pertinence" | "prix-asc" | "prix-desc";

export type CatalogQuery = {
  q?: string;
  category?: string;
  minCents?: number;
  maxCents?: number;
  sort?: CatalogSort;
  page?: number;
};

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

export const getCategories = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw error;
  return data;
});

/** Active categories as a tree; a category whose parent is hidden is hidden too. */
export const getCategoryTree = cache(async () => categoryTree(await getCategories()));

/** Ids a catalogue query may show: one category and its sub-categories, or every visible category. */
async function scopeIds(categorySlug?: string) {
  const tree = await getCategoryTree();
  if (!categorySlug) return tree.list.map((c) => c.id);
  const category = tree.bySlug(categorySlug);
  return category ? tree.descendantIds(category.id) : [];
}

export type FeatureFilter = { label: string; value: string };

export async function searchProducts(query: CatalogQuery & { features?: FeatureFilter[] }) {
  const supabase = await createClient();
  const page = Math.max(1, query.page ?? 1);
  const ids = await scopeIds(query.category);
  if (!ids.length) return { products: [] as CatalogProduct[], total: 0, page: 1, pageCount: 1 };
  let request = supabase
    .from("products")
    .select(PRODUCT_SELECT, { count: "exact" })
    .eq("is_active", true)
    .in("category_id", ids);

  if (query.q) request = request.ilike("name", `%${escapeLike(query.q)}%`);
  // jsonb containment: the product has a feature with exactly this label and value.
  for (const f of query.features ?? []) request = request.filter("features", "cs", JSON.stringify([f]));
  if (query.minCents !== undefined) request = request.gte("daily_price_cents", query.minCents);
  if (query.maxCents !== undefined) request = request.lte("daily_price_cents", query.maxCents);

  if (query.sort === "prix-asc") request = request.order("daily_price_cents", { ascending: true });
  else if (query.sort === "prix-desc") request = request.order("daily_price_cents", { ascending: false });
  else request = request.order("is_featured", { ascending: false }).order("name");

  const { data, error, count } = await request
    .order("sort_order", { referencedTable: "product_images" })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) throw error;
  return {
    products: data as unknown as CatalogProduct[],
    total: count ?? 0,
    page,
    pageCount: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)),
  };
}

export async function getFeaturedProducts(limit = 8) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .eq("is_featured", true)
    .in("category_id", await scopeIds())
    .order("sort_order", { referencedTable: "product_images" })
    .limit(limit);
  if (error) throw error;
  return data as unknown as CatalogProduct[];
}

/** Active products by id, kept in the given order (CMS blocks, mega menu, comparator); missing ones are skipped. */
export async function getProductsByIds(ids: string[]) {
  if (!ids.length) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .in("id", ids)
    .in("category_id", await scopeIds())
    .order("sort_order", { referencedTable: "product_images" });
  if (error) throw error;
  const products = data as unknown as CatalogProduct[];
  return ids.flatMap((id) => products.filter((p) => p.id === id));
}

/** Products for a CMS "products" block: featured, one category (with its sub-categories), or a hand-picked list. */
export async function getProductSelection(sel: { source: "featured" | "category" | "manual"; category: string; product_ids: string[]; limit: number }) {
  if (sel.source === "featured") return getFeaturedProducts(sel.limit);
  if (sel.source === "manual") return (await getProductsByIds(sel.product_ids)).slice(0, sel.limit);
  return (await searchProducts({ category: sel.category })).products.slice(0, sel.limit);
}

export const getProductBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("is_active", true)
    .in("category_id", await scopeIds())
    .order("sort_order", { referencedTable: "product_images" })
    .maybeSingle();
  if (error) throw error;
  return data as unknown as CatalogProduct | null;
});

export async function getSimilarProducts(categoryId: string, excludeId: string, limit = 4) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .eq("category_id", categoryId)
    .neq("id", excludeId)
    .order("is_featured", { ascending: false })
    .order("sort_order", { referencedTable: "product_images" })
    .limit(limit);
  if (error) throw error;
  return data as unknown as CatalogProduct[];
}

/** Distinct values of each filterable feature among the products in scope (labels chosen in the admin). */
export async function getFilterOptions(labels: string[], categorySlug?: string) {
  if (!labels.length) return [];
  const ids = await scopeIds(categorySlug);
  if (!ids.length) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("features").eq("is_active", true).in("category_id", ids);
  if (error) throw error;
  return labels
    .map((label) => {
      const values = new Set<string>();
      for (const p of data) for (const f of (Array.isArray(p.features) ? p.features : []) as FeatureFilter[]) if (f?.label === label && typeof f.value === "string") values.add(f.value);
      return { label, values: [...values].sort((a, b) => a.localeCompare(b, "fr", { numeric: true })) };
    })
    .filter((o) => o.values.length > 0);
}

/** Active products by slug, in the given order (comparator); unknown or hidden ones are skipped. */
export async function getProductsBySlugs(slugs: string[]) {
  if (!slugs.length) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .in("slug", slugs)
    .in("category_id", await scopeIds())
    .order("sort_order", { referencedTable: "product_images" });
  if (error) throw error;
  const products = data as unknown as CatalogProduct[];
  return slugs.flatMap((s) => products.filter((p) => p.slug === s));
}
