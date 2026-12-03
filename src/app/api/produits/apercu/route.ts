import { getProductsBySlugs } from "@/lib/data/catalog";

export type ProductPreview = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  dailyPriceCents: number;
  stock: number;
  images: { url: string; alt: string | null }[];
  features: { label: string; value: string }[];
  category: string | null;
};

/** Product cards and side panel of the assistant chat: active, visible products only (visitor's RLS, same as the catalogue). */
export async function GET(request: Request) {
  const slugs = [...new Set((new URL(request.url).searchParams.get("slugs") ?? "").split(",").map((s) => s.trim()).filter((s) => /^[\w-]{1,160}$/.test(s)))].slice(0, 8);
  const products = await getProductsBySlugs(slugs).catch(() => []);
  const previews: ProductPreview[] = products.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    shortDescription: p.short_description,
    dailyPriceCents: p.daily_price_cents,
    stock: p.stock_quantity,
    images: p.product_images.slice(0, 6).map((image) => ({ url: image.url, alt: image.alt })),
    features: (Array.isArray(p.features) ? p.features : [])
      .filter((f): f is { label: string; value: string } => typeof f === "object" && f !== null && typeof (f as { label?: unknown }).label === "string" && typeof (f as { value?: unknown }).value === "string")
      .slice(0, 12),
    category: p.categories?.name ?? null,
  }));
  return Response.json({ products: previews }, { headers: { "Cache-Control": "private, max-age=60" } });
}
