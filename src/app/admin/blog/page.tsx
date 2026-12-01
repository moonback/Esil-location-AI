import { Trash2 } from "lucide-react";
import { deleteBlogCategory, saveBlogCategory } from "@/app/actions/admin-cms";
import { ActionButton } from "@/components/admin/action-button";
import { BlogCategoryForm, NewPageButton } from "@/components/admin/cms/new-page-button";
import { PagesTable } from "@/components/admin/cms/pages-table";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Blog" };

export default async function AdminBlogPage() {
  const db = await createClient();
  const { data: categories } = await db.from("blog_categories").select("id, name, pages(count)").order("sort_order").order("name");

  return (
    <>
      <AdminHeader title="Blog" description="Articles reliés au catalogue : ajoutez un bloc « Sélection de produits » pour renvoyer vers le matériel." actions={<NewPageButton kind="post" />} />
      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <Panel title="Articles"><PagesTable kind="post" /></Panel>
        <Panel title="Catégories">
          <ul className="mb-4 space-y-1 text-sm">
            {(categories ?? []).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2">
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
