import { treeOptions } from "@/lib/categories";
import { ProductForm } from "@/components/admin/product-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Nouveau produit" };

export default async function NewProductPage() {
  const db = await createClient();
  const { data: categories } = await db.from("categories").select("id, name, slug, parent_id, sort_order").order("sort_order").order("name");
  return (
    <>
      <AdminHeader title="Nouveau produit" description="Les images s'ajoutent après la création du produit." />
      <Panel>
        <ProductForm
          id={null}
          categories={treeOptions(categories ?? [])}
          defaults={{ category_id: "", name: "", slug: "", short_description: "", description: "", seo_title: "", seo_description: "", seo_focus_keyword: "", seo_keywords: "", features: [], daily_price_cents: 0, stock_quantity: 0, is_active: true, is_featured: false, degressive_pricing: true, weekend_pricing: false }}
        />
      </Panel>
    </>
  );
}
