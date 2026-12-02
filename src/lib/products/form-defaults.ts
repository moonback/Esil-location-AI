import type { Database } from "@/types/database";

type ProductRow = Database["public"]["Tables"]["products"]["Row"];

/** ProductForm default values from a products row (admin edit page and front-office edit modal). */
export function productFormDefaults(product: ProductRow) {
  return {
    category_id: product.category_id,
    name: product.name,
    slug: product.slug,
    short_description: product.short_description ?? "",
    description: product.description ?? "",
    seo_title: product.seo_title ?? "",
    seo_description: product.seo_description ?? "",
    seo_focus_keyword: product.seo_focus_keyword ?? "",
    seo_keywords: (product.seo_keywords ?? []).join(", "),
    features: (Array.isArray(product.features) ? product.features : []) as { label: string; value: string }[],
    daily_price_cents: product.daily_price_cents,
    stock_quantity: product.stock_quantity,
    is_active: product.is_active,
    is_featured: product.is_featured,
    degressive_pricing: product.degressive_pricing ?? true, // column missing until migration 030
  };
}
