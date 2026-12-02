import { Trash2 } from "lucide-react";
import { deleteBlogCategory, saveBlogCategory } from "@/app/actions/admin-cms";
import { ActionButton } from "@/components/admin/action-button";
import { AiPageButton, BlogCategoryForm, NewPageButton } from "@/components/admin/cms/new-page-button";
import { PagesTable } from "@/components/admin/cms/pages-table";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Blog" };

export default async function AdminBlogPage() {
  const db = await createClient();
  const { data: categories } = await db.from("blog_categories").select("id, name, pages(count)").order("sort_order").order("name");

  return (
    <>
      <AdminHeader title="Blog" description="Articles reliés au catalogue : ajoutez un bloc « Sélection de produits » pour renvoyer vers le matériel." actions={<><AiPageButton kind="post" categories={(categories ?? []).map(({ id, name }) => ({ id, name }))} /><NewPageButton kind="post" /></>} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Articles" description="Gérez les contenus éditoriaux et leur publication."><PagesTable kind="post" /></Panel>
        <Panel title="Catégories" description="Organisez les articles par thématique.">
          <ul className="mb-5 space-y-1.5 text-sm">
            {(categories ?? []).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition hover:bg-muted/60">
                <span>{c.name} <span className="text-muted-foreground">({c.pages[0]?.count ?? 0})</span></span>
                <ActionButton action={deleteBlogCategory.bind(null, c.id)} size="icon-sm" variant="ghost" aria-label={`Supprimer ${c.name}`} confirm={{ title: `Supprimer « ${c.name} » ?`, description: "Les articles de cette catégorie resteront publiés, sans catégorie.", label: "Supprimer" }}>
                  <Trash2 className="text-destructive" />
                </ActionButton>
              </li>
            ))}
            {!categories?.length && <li className="text-muted-foreground">Aucune catégorie.</li>}
          </ul>
          <BlogCategoryForm action={saveBlogCategory} />
        </Panel>
      </div>
    </>
  );
}
