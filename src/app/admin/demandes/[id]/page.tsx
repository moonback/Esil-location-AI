import Link from "next/link";
import { notFound } from "next/navigation";
import { FilePlus2, XCircle } from "lucide-react";
import { z } from "zod";
import { addRequestNote, createQuoteFromRequest, updateRequestStatus } from "@/app/actions/admin-ops";
import { ActionButton, ActionSelect } from "@/components/admin/action-button";
import { AuditTrail } from "@/components/admin/audit-trail";
import { NoteForm } from "@/components/admin/note-form";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { Button } from "@/components/ui/button";
import { DEPOT_PICKUP, frDate, logisticsDetails } from "@/lib/email/templates";
import { requestStatus } from "@/lib/labels";
import { daysCell, formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Demande" };

export default async function AdminRequestPage({ params }: PageProps<"/admin/demandes/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const [{ data: r }, { data: notes }] = await Promise.all([
    db.from("quote_requests").select("*, quote_items(*), quotes(id, quote_number, status, total_cents, created_at)").eq("id", id).maybeSingle(),
    db.from("quote_request_notes").select("id, body, created_at, profiles(first_name, last_name)").eq("quote_request_id", id).order("created_at", { ascending: false }),
  ]);
  if (!r) notFound();
  const closed = ["confirmed", "rejected", "cancelled"].includes(r.status);
  const statusOptions = Object.entries(requestStatus)
    .filter(([value]) => value !== "confirmed" || r.status === "confirmed")
    .map(([value, { label }]) => ({ value, label }));

  return (
    <>
      <AdminHeader
        title={`Demande ${r.request_number}`}
        description={`Reçue le ${frDate(r.created_at.slice(0, 10))}${r.user_id ? " — client avec compte" : " — demande sans compte"}`}
        actions={
          <>
            {!closed && (
              <ActionButton action={createQuoteFromRequest.bind(null, r.id)}>
                <FilePlus2 /> Créer un devis
              </ActionButton>
            )}
            {!closed && (
              <ActionButton
                variant="outline"
                action={updateRequestStatus.bind(null, r.id, "rejected")}
                confirm={{ title: "Refuser cette demande ?", description: "Le statut passe à « Refusée ». Aucun email automatique n'est envoyé : contactez le client si besoin.", label: "Refuser la demande" }}
              >
                <XCircle /> Refuser la demande
              </ActionButton>
            )}
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr] xl:gap-6">
        <div className="min-w-0 space-y-5 xl:space-y-6">
          <Panel title="Matériel demandé">
            <DataTable head={["Produit", "Qté", "Prix / jour", "Jours", "Total"]}>
              {r.quote_items.map((i) => (
                <tr key={i.id}>
                  <td>{i.product_id ? <Link href={`/admin/produits/${i.product_id}`} className="hover:underline">{i.product_name}</Link> : `${i.product_name} (supprimé)`}</td>
                  <td>{i.quantity}</td>
                  <td>{formatEuros(i.daily_price_cents)}</td>
                  <td>{daysCell(i.days, i.billed_days)}</td>
                  <td>{formatEuros(i.line_total_cents ?? 0)}</td>
                </tr>
              ))}
            </DataTable>
            <p className="mt-3 text-right text-sm font-semibold">Estimation : {formatEuros(r.estimated_total_cents)}</p>
          </Panel>

          <Panel title="Devis liés">
            {r.quotes.length === 0 ? (
              <p className="text-muted-foreground text-sm">Aucun devis pour cette demande.</p>
            ) : (
              <ul className="divide-y divide-[#eee9df]">
                {r.quotes.map((q) => (
                  <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <Link href={`/admin/devis/${q.id}`} className="font-medium hover:underline">{q.quote_number}</Link>
                    <span>{formatEuros(q.total_cents)}</span>
                    <StatusBadge kind="quote" status={q.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Notes internes (invisibles pour le client)">
            <NoteForm action={addRequestNote.bind(null, r.id)} />
            <ul className="mt-4 space-y-3">
              {(notes ?? []).map((n) => (
                <li key={n.id} className="rounded-xl border border-[#eee9df] bg-[#f8f6f1] p-4 text-sm">
                  <p className="whitespace-pre-line">{n.body}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {[n.profiles?.first_name, n.profiles?.last_name].filter(Boolean).join(" ") || "Admin"} — {new Date(n.created_at).toLocaleString("fr-FR")}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="min-w-0 space-y-5 xl:space-y-6">
          <Panel title="Statut">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge kind="request" status={r.status} />
              {r.status !== "confirmed" && <ActionSelect label="Changer le statut" value={r.status} options={statusOptions} action={updateRequestStatus.bind(null, r.id)} />}
            </div>
          </Panel>
          <Panel title="Client">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-muted-foreground">Nom</dt><dd>{r.first_name} {r.last_name}</dd></div>
              <div><dt className="text-muted-foreground">Email</dt><dd><a href={`mailto:${r.email}`} className="hover:underline">{r.email}</a></dd></div>
              <div><dt className="text-muted-foreground">Téléphone</dt><dd><a href={`tel:${r.phone.replace(/\s/g, "")}`} className="hover:underline">{r.phone}</a></dd></div>
              {r.user_id && <div><Button asChild size="sm" variant="outline"><Link href={`/admin/clients/${r.user_id}`}>Fiche client</Link></Button></div>}
            </dl>
          </Panel>
          <Panel title="Événement">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-muted-foreground">Type</dt><dd>{r.event_type}</dd></div>
              <div><dt className="text-muted-foreground">Dates</dt><dd>du {frDate(r.start_date)} au {frDate(r.end_date)}</dd></div>
              <div><dt className="text-muted-foreground">Adresse</dt><dd>{r.event_address}</dd></div>
              {r.delivery_mode === "pickup" ? <div><dt className="text-muted-foreground">Retrait</dt><dd>{DEPOT_PICKUP}</dd></div> : r.delivery_address && <div><dt className="text-muted-foreground">Livraison</dt><dd>{r.delivery_address}</dd></div>}
              {logisticsDetails(r).length > 0 && <div className="sm:col-span-2"><dt className="text-muted-foreground">Logistique</dt><dd>{logisticsDetails(r).join(" · ")}</dd></div>}
              {r.comment && <div><dt className="text-muted-foreground">Commentaire</dt><dd className="whitespace-pre-line">{r.comment}</dd></div>}
            </dl>
          </Panel>
          <Panel title="Historique">
            <AuditTrail table="quote_requests" recordId={r.id} />
          </Panel>
        </div>
      </div>
    </>
  );
}
