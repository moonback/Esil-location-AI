import { Pencil, Plus, Trash2 } from "lucide-react";
import { deleteFaq, saveFaq } from "@/app/actions/admin-cms";
import { ActionButton } from "@/components/admin/action-button";
import { RecordDialog, type RecordField } from "@/components/admin/cms/record-dialog";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "FAQ" };

export default async function AdminFaqPage() {
  const db = await createClient();
  const { data } = await db.from("faq_items").select("*").order("theme").order("sort_order").order("question");
  const list = data ?? [];
  const themes = [...new Set(list.map((q) => q.theme))];
  const fields: RecordField[] = [
    { name: "theme", label: "Thème", type: "text", list: themes, hint: "Ex. Réservation, Livraison, Paiement." },
    { name: "question", label: "Question", type: "text" },
    { name: "answer", label: "Réponse", type: "textarea", hint: "Ligne vide = nouveau paragraphe · **gras** · [texte](/lien)" },
    { name: "sort_order", label: "Ordre dans le thème", type: "number" },
    { name: "is_active", label: "Visible sur le site", type: "checkbox" },
  ];

  return (
    <>
      <AdminHeader
        title="Questions fréquentes"
        description="Affichées sur /faq, regroupées par thème, et dans les blocs FAQ des pages."
        actions={<RecordDialog title="Nouvelle question" fields={fields} defaults={{ theme: themes[0] ?? "", question: "", answer: "", sort_order: 10, is_active: true }} action={saveFaq.bind(null, null)} trigger={<Button><Plus /> Ajouter une question</Button>} />}
      />
      <Panel title="Base de connaissances" description="Questions classées par thème, avec contrôle de visibilité et d’ordre d’affichage.">
        <DataTable head={["Thème", "Question", "Ordre", "Statut", "Actions"]} empty={list.length ? undefined : "Aucune question."}>
          {list.map((q) => (
            <tr key={q.id}>
              <td className="text-muted-foreground whitespace-nowrap">{q.theme}</td>
              <td className="font-medium">{q.question}</td>
              <td>{q.sort_order}</td>
              <td><span className={q.is_active ? "rounded bg-[#e7f3e8] px-2 py-0.5 text-[#24622b]" : "bg-muted text-muted-foreground rounded px-2 py-0.5"}>{q.is_active ? "Visible" : "Masquée"}</span></td>
              <td>
                <div className="flex gap-1">
                  <RecordDialog title="Modifier la question" fields={fields} defaults={{ theme: q.theme, question: q.question, answer: q.answer, sort_order: q.sort_order, is_active: q.is_active }} action={saveFaq.bind(null, q.id)} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Modifier ${q.question}`}><Pencil /></Button>} />
                  <ActionButton action={deleteFaq.bind(null, q.id)} size="icon-sm" variant="ghost" aria-label={`Supprimer ${q.question}`} confirm={{ title: "Supprimer cette question ?", description: q.question, label: "Supprimer" }}><Trash2 className="text-destructive" /></ActionButton>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </>
  );
}
