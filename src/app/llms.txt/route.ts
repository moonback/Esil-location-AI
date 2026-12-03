import { categoryTree } from "@/lib/categories";
import { HOME_SLUG, readContent } from "@/lib/cms/schema";
import { buildLlmText } from "@/lib/seo/llms";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { publicEnv } from "@/lib/env";

export const revalidate = 3600;

/** Public machine-readable site guide for AI answer engines and other assistants. */
export async function GET() {
  // Anonymous client: RLS exposes only public catalogue and published CMS records.\n  const db = createClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseKey, { auth: { persistSession: false } });
  const [{ data: categories, error: categoriesError }, { data: products, error: productsError }, { data: pages, error: pagesError }] = await Promise.all([
    db.from("categories").select("id, name, slug, parent_id, sort_order").eq("is_active", true),
    db.from("products").select("name, slug, short_description, category_id").eq("is_active", true).order("updated_at", { ascending: false }).limit(200),
    db.from("published_pages").select("kind, slug, content").neq("slug", HOME_SLUG).order("updated_at", { ascending: false }).limit(100),
  ]);

  const error = categoriesError ?? productsError ?? pagesError;
  if (error) return new Response("Temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });

  const visibleCategories = categoryTree(categories ?? []).list;
  const visibleIds = new Set(visibleCategories.map((category) => category.id));
  const contentPages = (pages ?? []).flatMap((page) => {
    if ((page.kind !== "page" && page.kind !== "post") || !page.slug) return [];
    const content = readContent(page.content);
    return [{ kind: page.kind, slug: page.slug, title: content.title, description: content.description || content.excerpt }];
  });

  const body = buildLlmText({
    siteUrl: publicEnv.siteUrl,
    categories: visibleCategories.map(({ name, slug }) => ({ name, slug })),
    products: (products ?? []).filter((product) => visibleIds.has(product.category_id)).map(({ name, slug, short_description }) => ({ name, slug, short_description })),
    pages: contentPages,
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
