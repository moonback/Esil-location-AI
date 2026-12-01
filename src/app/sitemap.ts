import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { categoryTree } from "@/lib/categories";
import { HOME_SLUG } from "@/lib/cms/schema";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Anonymous client: the sitemap lists exactly what RLS shows to visitors.
  const db = createClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseKey, { auth: { persistSession: false } });
  const [{ data: products }, { data: categories }, { data: cms }] = await Promise.all([
    db.from("products").select("slug, category_id, updated_at").eq("is_active", true),
    db.from("categories").select("id, name, slug, parent_id, sort_order, updated_at").eq("is_active", true),
    db.from("published_pages").select("kind, slug, updated_at").neq("slug", HOME_SLUG),
  ]);
  // Same visibility rule as the catalogue pages: a hidden parent hides its subtree (those URLs answer 404).
  const visible = categoryTree(categories ?? []).list;
  const visibleIds = new Set(visible.map((c) => c.id));
  const base = publicEnv.siteUrl;
  // Only indexable URLs: /demande-de-devis is noindex, so it stays out of the sitemap.
  const pages = ["", "/catalogue", "/categories", "/contact", "/blog", "/faq", "/mentions-legales", "/conditions-generales"];
  return [
    ...pages.map((path) => ({ url: `${base}${path}`, changeFrequency: "weekly" as const, priority: path === "" ? 1 : 0.6 })),
    ...(cms ?? []).map((p) => ({ url: `${base}${p.kind === "post" ? "/blog" : ""}/${p.slug}`, lastModified: p.updated_at, priority: 0.7 })),
    ...visible.map((c) => ({ url: `${base}/catalogue?categorie=${c.slug}`, lastModified: c.updated_at, priority: 0.7 })),
    ...(products ?? []).filter((p) => visibleIds.has(p.category_id)).map((p) => ({ url: `${base}/produits/${p.slug}`, lastModified: p.updated_at, priority: 0.8 })),
  ];
}
