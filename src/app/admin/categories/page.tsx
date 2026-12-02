import Image from "next/image";
import { ArrowDown, ArrowUp, ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteCategory, moveCategory } from "@/app/actions/admin-catalog";
import { ActionButton } from "@/components/admin/action-button";
import { BulkSelectionProvider, CategoryBulkBar, RowCheckbox, SelectAllCheckbox } from "@/components/admin/bulk-actions";
import { CatalogWipe } from "@/components/admin/wipe-button";
import { CategoryDialog } from "@/components/admin/category-dialog";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { categoryTree } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Catégories" };

export default async function AdminCategoriesPage() {
  const db = await createClient();
  const { data: categories } = await db.from("categories").select("*, products(count)").order("sort_order").order("name");
  const all = categories ?? [];
  const tree = categoryTree(all);
  // Depth-first so each sub-category sits under its parent; depth drives the indentation.
  const list = tree.top.flatMap((top) => [top, ...tree.children(top.id).flatMap((c) => [c, ...tree.children(c.id)])]);
  const depth = (id: string) => tree.ancestors(id).length - 1;
  const label = (id: string) => tree.ancestors(id).map((c) => c.name).join(" › ");
  // Only levels 1 and 2 can receive children (three levels maximum).
  const parents = list.filter((c) => depth(c.id) < 2).map((c) => ({ id: c.id, label: label(c.id) }));
  const nextOrder = (tree.top.at(-1)?.sort_order ?? 0) + 10;
  const defaults = (c?: (typeof all)[number]) => ({
    name: c?.name ?? "",
    slug: c?.slug ?? "",
    description: c?.description ?? "",
    intro: c?.intro ?? "",
    seo_title: c?.seo_title ?? "",
    seo_description: c?.seo_description ?? "",
    seo_focus_keyword: c?.seo_focus_keyword ?? "",
    parent_id: c?.parent_id ?? "",
    sort_order: c?.sort_order ?? nextOrder,
    is_active: c?.is_active ?? true,
  });

  return (
    <>
      <AdminHeader
        title="Gestion des catégories"
        description="L'ordre défini ici est celui du site ; les flèches déplacent une catégorie parmi ses voisines de même niveau."
        actions={
          <>
          <CatalogWipe />
          <CategoryDialog
            id={null}
            parents={parents}
            defaults={defaults()}
            trigger={<Button><Plus /> Ajouter une catégorie</Button>}
          />
          </>
        }
      />
      <Panel>
        <BulkSelectionProvider key={list.map((c) => c.id).join()}>
        <DataTable head={[<SelectAllCheckbox key="all" ids={list.map((c) => c.id)} label="Sélectionner toutes les catégories" />, "Ordre", "Image", "Nom", "Slug", "Produits", "Statut", "Actions"]} empty={list.length ? undefined : "Aucune catégorie."}>
          {list.map((c, i) => (
            <tr key={c.id}>
              <td><RowCheckbox id={c.id} label={c.name} /></td>
              <td>
                <div className="flex">
                  <ActionButton action={moveCategory.bind(null, c.id, "up")} size="icon-sm" variant="ghost" aria-label={`Monter ${c.name}`}><ArrowUp /></ActionButton>
                  <ActionButton action={moveCategory.bind(null, c.id, "down")} size="icon-sm" variant="ghost" aria-label={`Descendre ${c.name}`}><ArrowDown /></ActionButton>
                  <span className="sr-only">Position {i + 1}</span>
                </div>
              </td>
              <td>
                <div className="relative h-12 w-[4.25rem] overflow-hidden rounded-lg border border-[#e9e4da] bg-[#f1eee8]">
                  {c.image_url ? <Image src={c.image_url} alt="" fill sizes="56px" className="object-cover" /> : <ImageOff className="text-sand absolute inset-0 m-auto size-4" />}
                </div>
              </td>
              <td className="font-semibold text-[#29261f]" style={{ paddingLeft: `${0.5 + depth(c.id) * 1.5}rem` }}>{depth(c.id) > 0 && <span className="text-muted-foreground" aria-hidden>↳ </span>}{c.name}</td>
              <td className="font-mono text-xs text-[#8a847a]">{c.slug}</td>
              <td>{c.products[0]?.count ?? 0}</td>
              <td>
                <span className={c.is_active ? "rounded bg-[#e7f3e8] px-2 py-0.5 text-[#24622b]" : "bg-muted text-muted-foreground rounded px-2 py-0.5"}>{c.is_active ? "Active" : "Masquée"}</span>
              </td>
              <td>
                <div className="flex gap-1">
                  <CategoryDialog
                    id={c.id}
                    parents={parents}
                    defaults={defaults(c)}
                    trigger={<Button size="icon-sm" variant="ghost" aria-label={`Modifier ${c.name}`}><Pencil /></Button>}
                  />
                  <ActionButton
                    action={deleteCategory.bind(null, c.id)}
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Supprimer ${c.name}`}
                    confirm={{ title: `Supprimer « ${c.name} » ?`, description: "Possible uniquement si la catégorie ne contient ni produit ni sous-catégorie.", label: "Supprimer" }}
                  >
                    <Trash2 className="text-destructive" />
                  </ActionButton>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
        <CategoryBulkBar parents={parents} categories={list.map((c) => ({ id: c.id, label: label(c.id) }))} />
        </BulkSelectionProvider>
      </Panel>
    </>
  );
}
