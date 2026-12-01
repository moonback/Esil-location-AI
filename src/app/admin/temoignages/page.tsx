import { Pencil, Plus, Trash2 } from "lucide-react";
import { deleteTestimonial, saveTestimonial } from "@/app/actions/admin-cms";
import { ActionButton } from "@/components/admin/action-button";
import { RecordDialog, type RecordField } from "@/components/admin/cms/record-dialog";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Témoignages" };

const fields: RecordField[] = [
  { name: "author_name", label: "Nom affiché", type: "text", hint: "Ex. « Claire M. » : demandez au client comment il souhaite être cité." },
  { name: "author_context", label: "Contexte", type: "text", hint: "Ex. Mariage, juin 2026 · Société Dupont" },
  { name: "quote", label: "Témoignage", type: "textarea" },
  { name: "rating", label: "Note", type: "select", options: [["0", "Sans note"], ["5", "5 / 5"], ["4", "4 / 5"], ["3", "3 / 5"], ["2", "2 / 5"], ["1", "1 / 5"]] },
  { name: "consent_on", label: "Date de l'accord du client", type: "date", hint: "Obligatoire pour publier. Conservez la preuve de l'accord (email, formulaire)." },
  { name: "sort_order", label: "Ordre d'affichage", type: "number" },
  { name: "is_published", label: "Publié sur le site", type: "checkbox" },
];

export default async function AdminTestimonialsPage() {
  const db = await createClient();
  const { data } = await db.from("testimonials").select("*").order("sort_order").order("created_at", { ascending: false });
  const list = data ?? [];
  const defaults = (t?: (typeof list)[number]) => ({
    author_name: t?.author_name ?? "",
    author_context: t?.author_context ?? "",
    quote: t?.quote ?? "",
    rating: String(t?.rating ?? 0),
    consent_on: t?.consent_on ?? "",
    sort_order: t?.sort_order ?? 10,
    is_published: t?.is_published ?? false,
  });

  return (
    <>
      <AdminHeader
        title="Témoignages"
        description="Seuls les témoignages publiés avec l'accord daté du client apparaissent dans les blocs « Témoignages »."
        actions={<RecordDialog title="Nouveau témoignage" fields={fields} defaults={defaults()} action={saveTestimonial.bind(null, null)} trigger={<Button><Plus /> Ajouter un témoignage</Button>} />}
      />
      <Panel title="Avis clients" description="Vérifiez le consentement et le statut de publication avant toute mise en ligne.">
        <DataTable head={["Client", "Témoignage", "Note", "Accord", "Statut", "Actions"]} empty={list.length ? undefined : "Aucun témoignage."}>
          {list.map((t) => (
            <tr key={t.id}>
              <td className="font-medium whitespace-nowrap">{t.author_name}<span className="text-muted-foreground block text-xs font-normal">{t.author_context}</span></td>
              <td className="text-muted-foreground max-w-md truncate">{t.quote}</td>
              <td>{t.rating ? `${t.rating}/5` : "—"}</td>
              <td className="whitespace-nowrap">{t.consent_on ? new Date(t.consent_on).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : <span className="text-destructive">Manquant</span>}</td>
              <td><span className={t.is_published ? "rounded bg-[#e7f3e8] px-2 py-0.5 text-[#24622b]" : "bg-muted text-muted-foreground rounded px-2 py-0.5"}>{t.is_published ? "Publié" : "Non publié"}</span></td>
              <td>
                <div className="flex gap-1">
                  <RecordDialog title="Modifier le témoignage" fields={fields} defaults={defaults(t)} action={saveTestimonial.bind(null, t.id)} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Modifier le témoignage de ${t.author_name}`}><Pencil /></Button>} />
                  <ActionButton action={deleteTestimonial.bind(null, t.id)} size="icon-sm" variant="ghost" aria-label={`Supprimer le témoignage de ${t.author_name}`} confirm={{ title: "Supprimer ce témoignage ?", description: "Il disparaît du site et de l'administration.", label: "Supprimer" }}><Trash2 className="text-destructive" /></ActionButton>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </>
  );
}
