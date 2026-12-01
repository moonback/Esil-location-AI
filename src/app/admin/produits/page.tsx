import { treeOptions } from "@/lib/categories";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteProduct, setProductActive } from "@/app/actions/admin-catalog";
import { ActionButton } from "@/components/admin/action-button";
import { AdminHeader, DataTable, Pagination, Panel, pageRange, queryHref, readPage, readString, searchTerm, ADMIN_PAGE_SIZE } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Produits" };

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
  const href = (p: number) => queryHref("/admin/produits", { q, categorie: category, statut: status, page: p });

  return (
    <>
      <AdminHeader
        title="Gestion des produits"
        description={`${count ?? 0} produit(s)`}
        actions={<Button asChild><Link href="/admin/produits/nouveau"><Plus /> Ajouter un produit</Link></Button>}
      />
      <Panel>
        <form className="mb-5 flex flex-wrap gap-2 rounded-xl border border-[#eee9df] bg-[#f9f7f2] p-3" action="/admin/produits">
          <label htmlFor="p-q" className="sr-only">Rechercher</label>
          <input id="p-q" name="q" defaultValue={q} placeholder="Rechercher un produit…" className="border-input h-11 min-w-56 flex-1 rounded-lg border bg-[#fffefa] px-3 text-sm shadow-sm transition-shadow focus-visible:ring-2 focus-visible:ring-[#c7a45b]/30" />
          <label htmlFor="p-cat" className="sr-only">Catégorie</label>
          <select id="p-cat" name="categorie" defaultValue={category ?? ""} className="border-input h-11 rounded-lg border bg-[#fffefa] px-3 text-sm shadow-sm">
            <option value="">Toutes catégories</option>
            {treeOptions(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label htmlFor="p-st" className="sr-only">Statut</label>
          <select id="p-st" name="statut" defaultValue={status ?? ""} className="border-input h-9 rounded-md border bg-white px-2 text-sm">
            <option value="">Tous statuts</option>
            <option value="actif">Actifs</option>
            <option value="inactif">Inactifs</option>
          </select>
          <Button type="submit" variant="dark">Filtrer</Button>
        </form>
        <DataTable head={["Image", "Nom", "Catégorie", "Prix / jour", "Stock", "Statut", "Actions"]} empty={products?.length ? undefined : "Aucun produit ne correspond."}>
          {(products ?? []).map((p) => (
            <tr key={p.id}>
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
          ))}
        </DataTable>
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE)} href={href} />
      </Panel>
    </>
  );
}
