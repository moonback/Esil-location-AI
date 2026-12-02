import { treeOptions } from "@/lib/categories";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { z } from "zod";
import { ImageManager } from "@/components/admin/image-manager";
import { ProductForm } from "@/components/admin/product-form";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Modifier le produit" };

const REASONS = { initial: "Stock initial", adjustment: "Ajustement", rental_out: "Sortie location", rental_return: "Retour location" } as const;

export default async function EditProductPage({ params }: PageProps<"/admin/produits/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const [{ data: product }, { data: categories }, { data: movements }] = await Promise.all([
    db.from("products").select("*, product_images(id, url, sort_order)").eq("id", id).order("sort_order", { referencedTable: "product_images" }).maybeSingle(),
    db.from("categories").select("id, name, slug, parent_id, sort_order").order("sort_order").order("name"),
    db.from("stock_movements").select("id, reason, quantity_delta, stock_after, note, created_at").eq("product_id", id).order("created_at", { ascending: false }).limit(15),
  ]);
  if (!product) notFound();
  const features = (Array.isArray(product.features) ? product.features : []) as { label: string; value: string }[];

  return (
    <>
      <AdminHeader
        title={product.name}
        description={product.is_active ? "Visible dans le catalogue" : "Masqué du catalogue"}
        actions={product.is_active && <Button asChild variant="outline"><Link href={`/produits/${product.slug}`} target="_blank">Voir sur le site <ExternalLink /></Link></Button>}
      />
      <div className="space-y-6">
        <Panel title="Informations">
          <ProductForm
            id={product.id}
            categories={treeOptions(categories ?? [])}
            defaults={{
              category_id: product.category_id,
              name: product.name,
              slug: product.slug,
              short_description: product.short_description ?? "",
              description: product.description ?? "",
              seo_title: product.seo_title ?? "",
              seo_description: product.seo_description ?? "",
              seo_focus_keyword: product.seo_focus_keyword ?? "",
              seo_keywords: (product.seo_keywords ?? []).join(", "),
              features,
              daily_price_cents: product.daily_price_cents,
              stock_quantity: product.stock_quantity,
              is_active: product.is_active,
              is_featured: product.is_featured,
              degressive_pricing: product.degressive_pricing ?? true, // column missing until migration 030
              weekend_pricing: product.weekend_pricing ?? false, // column missing until migration 042
            }}
          />
        </Panel>
        <Panel title="Images">
          <ImageManager productId={product.id} images={product.product_images} />
        </Panel>
        <Panel title="Mouvements de stock récents">
          <DataTable head={["Date", "Motif", "Variation", "Stock après", "Référence"]} empty={movements?.length ? undefined : "Aucun mouvement."}>
            {(movements ?? []).map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{new Date(m.created_at).toLocaleString("fr-FR")}</td>
                <td>{REASONS[m.reason]}</td>
                <td className={m.quantity_delta < 0 ? "text-destructive" : "text-[#24622b]"}>{m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}</td>
                <td>{m.stock_after ?? "—"}</td>
                <td>{m.note ?? "—"}</td>
              </tr>
            ))}
          </DataTable>
        </Panel>
      </div>
    </>
  );
}
