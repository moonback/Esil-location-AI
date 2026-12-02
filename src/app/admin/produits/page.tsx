import { treeOptions } from "@/lib/categories";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteProduct, setProductActive } from "@/app/actions/admin-catalog";
import { ActionButton } from "@/components/admin/action-button";
import { BulkSelectionProvider, ProductBulkBar, RowCheckbox, SelectAllCheckbox } from "@/components/admin/bulk-actions";
import { CatalogWipe } from "@/components/admin/wipe-button";
import { ProductCsvImport } from "@/components/admin/product-csv-import";
import { AdminHeader, DataTable, Pagination, Panel, pageRange, queryHref, readPage, readString, searchTerm, ADMIN_PAGE_SIZE } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export const metadata = { title: "Produits" };
// The CSV import (a Server Action posted from this page) copies photos and can take a few minutes.
export const maxDuration = 300;

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/produits">) {
  const params = await searchParams;
  const q = readString(params.q);
  const category = readString(params.categorie);
  const status = readString(params.statut);
  const page = readPage(params.page);
  const db = await createClient();

  let query = db
    .from("products")
    .select("id, name, slug, daily_price_cents, stock_quantity, is_active, categories(name), product_images(url, sort_order)", { count: "exact" })
    .order("name")
    .order("sort_order", { referencedTable: "product_images" })
    .range(...pageRange(page));
  if (q) query = query.ilike("name", `%${searchTerm(q)}%`);
  if (category) query = query.eq("category_id", category);
  if (status === "actif") query = query.eq("is_active", true);
  if (status === "inactif") query = query.eq("is_active", false);

  const [{ data: products, count }, { data: categories }] = await Promise.all([
    query,
    db.from("categories").select("id, name, slug, parent_id, sort_order").order("sort_order").order("name"),
  ]);
  const productIds = (products ?? []).map((product) => product.id);
  const vectorDb = db as unknown as SupabaseClient;
  let vectorStatusAvailable = true;
  const embeddingsByProduct = new Map<string, { updated_at: string }>();
  const jobsByProduct = new Map<string, { last_error: string | null; attempts: number }>();
  if (productIds.length) {
    const [embeddingResult, jobResult] = await Promise.all([
      vectorDb.from("product_embeddings").select("product_id, updated_at").in("product_id", productIds),
      vectorDb.from("product_embedding_jobs").select("product_id, last_error, attempts").in("product_id", productIds),
    ]);
    vectorStatusAvailable = !embeddingResult.error && !jobResult.error;
    for (const embedding of embeddingResult.data ?? []) {
      embeddingsByProduct.set(embedding.product_id, { updated_at: embedding.updated_at });
    }
    for (const job of jobResult.data ?? []) {
      jobsByProduct.set(job.product_id, { last_error: job.last_error, attempts: job.attempts });
    }
  }
  const categoryOptions = treeOptions(categories ?? []);
  const href = (p: number) => queryHref("/admin/produits", { q, categorie: category, statut: status, page: p });

  return (
    <>
      <AdminHeader
        title="Gestion des produits"
        description={`${count ?? 0} produit(s)`}
        actions={<><CatalogWipe /><ProductCsvImport /><Button asChild><Link href="/admin/produits/nouveau"><Plus /> Ajouter un produit</Link></Button></>}
      />
      <Panel>
        {!vectorStatusAvailable && (
          <p role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Statuts d&apos;indexation indisponibles. Vérifiez que les migrations de recherche vectorielle sont appliquées.
          </p>
        )}
        <form className="mb-5 flex flex-wrap gap-2 rounded-xl border border-[#eee9df] bg-[#f9f7f2] p-3" action="/admin/produits">
          <label htmlFor="p-q" className="sr-only">Rechercher</label>
          <input id="p-q" name="q" defaultValue={q} placeholder="Rechercher un produit…" className="border-input h-11 min-w-56 flex-1 rounded-lg border bg-[#fffefa] px-3 text-sm shadow-sm transition-shadow focus-visible:ring-2 focus-visible:ring-[#c7a45b]/30" />
          <label htmlFor="p-cat" className="sr-only">Catégorie</label>
          <select id="p-cat" name="categorie" defaultValue={category ?? ""} className="border-input h-11 max-w-full rounded-lg border bg-[#fffefa] px-3 text-sm shadow-sm">
            <option value="">Toutes catégories</option>
            {categoryOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label htmlFor="p-st" className="sr-only">Statut</label>
          <select id="p-st" name="statut" defaultValue={status ?? ""} className="border-input h-9 rounded-md border bg-white px-2 text-sm">
            <option value="">Tous statuts</option>
            <option value="actif">Actifs</option>
            <option value="inactif">Inactifs</option>
          </select>
          <Button type="submit" variant="dark">Filtrer</Button>
        </form>
        <BulkSelectionProvider key={productIds.join()}>
        <DataTable head={[<SelectAllCheckbox key="all" ids={productIds} label="Sélectionner tous les produits de la page" />, "Image", "Nom", "Catégorie", "Prix / jour", "Stock", "Statut", "Indexation", "Vectorisation", "Actions"]} empty={products?.length ? undefined : "Aucun produit ne correspond."}>
          {(products ?? []).map((p) => {
            const embedding = embeddingsByProduct.get(p.id);
            const job = jobsByProduct.get(p.id);
            const indexingLabel = !vectorStatusAvailable ? "Indisponible" : job ? (job.last_error ? "Erreur" : "En attente") : embedding ? "Indexé" : "Non indexé";
            const vectorLabel = !vectorStatusAvailable ? "Indisponible" : job ? (embedding ? "À actualiser" : "À vectoriser") : embedding ? "Vectorisé" : "Absent";
            const statusClass = (kind: "success" | "warning" | "danger" | "neutral") => ({
              success: "bg-[#e7f3e8] text-[#24622b]",
              warning: "bg-[#fff3d8] text-[#805b12]",
              danger: "bg-[#fde8e7] text-[#a12b24]",
              neutral: "bg-muted text-muted-foreground",
            })[kind];
            const indexingKind = !vectorStatusAvailable ? "neutral" : job?.last_error ? "danger" : job ? "warning" : embedding ? "success" : "neutral";
            const vectorKind = !vectorStatusAvailable ? "neutral" : job?.last_error ? "danger" : job ? "warning" : embedding ? "success" : "neutral";
            return (
            <tr key={p.id}>
              <td><RowCheckbox id={p.id} label={p.name} /></td>
              <td>
                <div className="relative size-14 overflow-hidden rounded-xl border border-[#e9e4da] bg-[#f1eee8]">
                  {p.product_images[0] ? <Image src={p.product_images[0].url} alt="" fill sizes="48px" className="object-cover" /> : <ImageOff className="text-sand absolute inset-0 m-auto size-4" />}
                </div>
              </td>
              <td className="font-semibold text-[#29261f]"><Link href={`/admin/produits/${p.id}`} className="transition-colors hover:text-[#806126]">{p.name}</Link></td>
              <td>{p.categories?.name}</td>
              <td className="whitespace-nowrap">{formatEuros(p.daily_price_cents)}</td>
              <td>{p.stock_quantity}</td>
              <td>
                <ActionButton action={setProductActive.bind(null, p.id, !p.is_active)} size="xs" variant="ghost" aria-label={p.is_active ? `Désactiver ${p.name}` : `Activer ${p.name}`}>
                  <span className={p.is_active ? "rounded bg-[#e7f3e8] px-2 py-0.5 text-[#24622b]" : "bg-muted text-muted-foreground rounded px-2 py-0.5"}>{p.is_active ? "Actif" : "Inactif"}</span>
                </ActionButton>
              </td>
              <td>
                <span
                  className={"rounded px-2 py-1 text-xs font-medium " + statusClass(indexingKind)}
                  title={job?.last_error ? "Erreur après " + job.attempts + " tentative(s) : " + job.last_error : undefined}
                >
                  {indexingLabel}
                </span>
              </td>
              <td>
                <span
                  className={"rounded px-2 py-1 text-xs font-medium " + statusClass(vectorKind)}
                  title={embedding ? "Dernière vectorisation : " + new Date(embedding.updated_at).toLocaleString("fr-FR") : job?.last_error ?? undefined}
                >
                  {vectorLabel}
                </span>
              </td>
              <td>
                <div className="flex gap-1">
                  <Button asChild size="icon-sm" variant="ghost" aria-label={`Modifier ${p.name}`}><Link href={`/admin/produits/${p.id}`}><Pencil /></Link></Button>
                  <ActionButton
                    action={deleteProduct.bind(null, p.id)}
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Supprimer ${p.name}`}
                    confirm={{ title: `Supprimer « ${p.name} » ?`, description: "Suppression définitive, images comprises. Un produit déjà loué ne peut pas être supprimé : désactivez-le.", label: "Supprimer" }}
                  >
                    <Trash2 className="text-destructive" />
                  </ActionButton>
                </div>
              </td>
            </tr>
            );
          })}
        </DataTable>
        <ProductBulkBar categories={categoryOptions} />
        </BulkSelectionProvider>
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE)} href={href} />
      </Panel>
    </>
  );
}
