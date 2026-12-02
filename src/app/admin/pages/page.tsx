import { AiPageButton, NewPageButton } from "@/components/admin/cms/new-page-button";
import { PagesTable } from "@/components/admin/cms/pages-table";
import { AdminHeader, Panel } from "@/components/admin/ui";

export const metadata = { title: "Pages" };

export default function AdminPagesPage() {
  return (
    <>
      <AdminHeader title="Pages du site" description="Composez l'accueil et les pages libres (Mariages, Séminaires, Zone de livraison…) à partir de blocs." actions={<><AiPageButton /><NewPageButton kind="page" /></>} />
      <Panel title="Bibliothèque des pages" description="Pages publiques, brouillons et publications programmées. La page d’accueil reste protégée contre la suppression."><PagesTable kind="page" /></Panel>
    </>
  );
}
