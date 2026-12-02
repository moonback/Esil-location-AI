import { getCategoryTree } from "@/lib/data/catalog";
import { categoryHref } from "@/lib/data/navigation";
import { HOME_SLUG } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";

export type SearchSuggestion = { kind: "product" | "category" | "page"; label: string; href: string; detail?: string; imageUrl?: string | null };

const escapeLike = (v: string) => v.replace(/[\\%_]/g, (c) => `\\${c}`);
// Accent-insensitive matching for the small lists filtered in memory (categories).
const fold = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Suggestions while typing: products, categories and published pages, read with the visitor's rights (RLS). */
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return Response.json({ suggestions: [] });
  const like = `%${escapeLike(q)}%`;
  const db = await createClient();
  const tree = await getCategoryTree();
  const visible = tree.list.map((c) => c.id);

  const [products, pages] = await Promise.all([
    db.from("products").select("name, slug, daily_price_cents, weekend_pricing, product_images(url, sort_order)").eq("is_active", true).in("category_id", visible).ilike("name", like).order("is_featured", { ascending: false }).order("name").limit(6),
    db.from("published_pages").select("kind, slug, content->>title").ilike("content->>title", like).neq("slug", HOME_SLUG).limit(4),
  ]);

  const suggestions: SearchSuggestion[] = [
    ...tree.list
      .filter((c) => fold(c.name).includes(fold(q)))
      .slice(0, 4)
      .map((c) => ({ kind: "category" as const, label: c.name, href: categoryHref(c.slug), detail: "Catégorie" })),
    ...(products.data ?? []).map((p) => ({
      kind: "product" as const,
      label: p.name,
      href: `/produits/${p.slug}`,
      detail: `${(p.daily_price_cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} ${p.weekend_pricing ? "TTC / week-end" : "TTC / jour"}`,
      imageUrl: [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null,
    })),
    ...(pages.data ?? []).map((p) => ({ kind: "page" as const, label: String(p.title ?? p.slug), href: p.kind === "post" ? `/blog/${p.slug}` : `/${p.slug}`, detail: p.kind === "post" ? "Article" : "Page" })),
  ];
  return Response.json({ suggestions }, { headers: { "Cache-Control": "private, max-age=30" } });
}
