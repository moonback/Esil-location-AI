import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, ExternalLink, FileDown, Undo2, Ban, Trash2 } from "lucide-react";
import { z } from "zod";
import { confirmRental, deleteQuote, setQuoteStatus } from "@/app/actions/admin-ops";
import { ActionButton } from "@/components/admin/action-button";
import { AuditTrail } from "@/components/admin/audit-trail";
import { QuoteEditor } from "@/components/admin/quote-editor";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { Button } from "@/components/ui/button";
import { DEPOT_PICKUP, frDate } from "@/lib/email/templates";
import { getSettings } from "@/lib/data/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Devis" };

export default async function AdminQuotePage({ params }: PageProps<"/admin/devis/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const [{ data: quote }, { data: products }, settings] = await Promise.all([
    db
      .from("quotes")
      .select("*, quote_items_pricing(*), quote_requests(id, request_number, first_name, last_name, email, phone, event_type, event_address, delivery_mode, delivery_address), rentals(id, rental_number, status)")
      .eq("id", id)
      .order("sort_order", { referencedTable: "quote_items_pricing" })
      .maybeSingle(),
    db.from("products").select("*").eq("is_active", true).order("name"),
    getSettings(),
  ]);
  if (!quote || !quote.quote_requests) notFound();
  const r = quote.quote_requests;
  const s = quote.status;
  const rental = quote.rentals;

  return (
    <>
      <AdminHeader
        title={`Devis ${quote.quote_number}`}
        description={`Demande ${r.request_number} — ${r.first_name} ${r.last_name}`}
        actions={
          <>
            <Button asChild variant="outline"><a href={`/api/admin/devis/${quote.id}/pdf`} target="_blank" rel="noopener"><FileDown /> Aperçu PDF</a></Button>
            {s !== "draft" && <Button asChild variant="outline"><Link href={`/devis/${quote.public_token}`} target="_blank">Page client <ExternalLink /></Link></Button>}
            {s === "accepted" && !quote.rentals && (
              <ActionButton
                action={confirmRental.bind(null, quote.id)}
                confirm={{ title: "Confirmer la location ?", description: "Le stock disponible est vérifié sur la période. En cas de conflit, la confirmation est refusée et rien n'est modifié.", label: "Confirmer la location" }}
              >
                <CalendarCheck /> Confirmer la location
              </ActionButton>
            )}
            {quote.rentals && <Button asChild variant="dark"><Link href={`/admin/locations/${quote.rentals.id}`}>Location {quote.rentals.rental_number}</Link></Button>}
            {s !== "draft" && (!rental || rental.status === "cancelled") && (
              <ActionButton
                variant="outline"
                action={setQuoteStatus.bind(null, quote.id, "draft")}
                confirm={{
                  title: "Repasser en brouillon ?",
                  description: rental
                    ? `La location annulée ${rental.rental_number} sera supprimée. Après modification, renvoyez le devis ; une nouvelle location sera créée à la confirmation.`
                    : s === "accepted"
                    ? "L'acceptation du client est annulée : après modification, renvoyez le devis pour qu'il l'accepte à nouveau."
                    : "Le client ne pourra plus répondre à cette version tant que le devis n'est pas renvoyé.",
                  label: "Repasser en brouillon",
                }}
              >
                <Undo2 /> Modifier (brouillon)
              </ActionButton>
            )}
            {s !== "cancelled" && !quote.rentals && s !== "draft" && (
              <ActionButton variant="ghost" action={setQuoteStatus.bind(null, quote.id, "cancelled")} confirm={{ title: "Annuler ce devis ?", description: "Le devis ne pourra plus être accepté.", label: "Annuler le devis" }}>
                <Ban /> Annuler
              </ActionButton>
            )}
            {s === "draft" && (
              <ActionButton variant="ghost" action={deleteQuote.bind(null, quote.id)} confirm={{ title: "Supprimer ce brouillon ?", description: "Suppression définitive du brouillon de devis.", label: "Supprimer" }}>
                <Trash2 className="text-destructive" /> Supprimer
              </ActionButton>
            )}
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[1fr_20rem] xl:gap-6">
        <Panel>
          <QuoteEditor
            quoteId={quote.id}
            editable={s === "draft"}
            lockedMessage={rental && rental.status !== "cancelled"
              ? `Ce devis est lié à la location ${rental.rental_number} : annulez d'abord la location, puis utilisez « Modifier (brouillon) » pour le modifier.`
              : "Ce devis n'est plus un brouillon : utilisez « Modifier (brouillon) » en haut de la page pour le modifier."}
            products={products ?? []}
            grid={settings.duration_coefficients ?? []}
            initial={{
              valid_until: quote.valid_until,
              start_date: quote.start_date,
              end_date: quote.end_date,
              delivery_fee_cents: quote.delivery_fee_cents,
              discount_cents: quote.discount_cents,
              extra_fees_cents: quote.extra_fees_cents,
              extra_fees_label: quote.extra_fees_label ?? "",
              conditions: quote.conditions ?? "",
              notes: quote.notes ?? "",
              lines: quote.quote_items_pricing.map((l) => ({ product_id: l.product_id, label: l.label, quantity: l.quantity, unit_price_cents: l.unit_price_cents, days: l.days, billed_days: l.billed_days })),
            }}
          />
        </Panel>
        <div className="min-w-0 space-y-5 xl:space-y-6">
          <Panel title="Statut">
            <StatusBadge kind="quote" status={s} />
            <dl className="mt-4 space-y-2 border-t border-[#eee9df] pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Émis le</dt><dd>{frDate(quote.issue_date)}</dd></div>
              {quote.sent_at && <div className="flex justify-between"><dt className="text-muted-foreground">Envoyé</dt><dd>{new Date(quote.sent_at).toLocaleDateString("fr-FR")}</dd></div>}
              {quote.responded_at && <div className="flex justify-between"><dt className="text-muted-foreground">Réponse</dt><dd>{new Date(quote.responded_at).toLocaleDateString("fr-FR")}</dd></div>}
            </dl>
          </Panel>
          <Panel title="Client">
            <p className="rounded-xl bg-[#f8f6f1] p-4 text-sm leading-7">{r.first_name} {r.last_name}<br />{r.email}<br />{r.phone}</p>
            <p className="text-muted-foreground mt-2 text-sm">{r.event_type} — {r.delivery_mode === "pickup" ? DEPOT_PICKUP : r.delivery_address ?? r.event_address}</p>
            <Button asChild size="sm" variant="outline" className="mt-3"><Link href={`/admin/demandes/${r.id}`}>Voir la demande</Link></Button>
          </Panel>
          <Panel title="Historique"><AuditTrail table="quotes" recordId={quote.id} /></Panel>
        </div>
      </div>
    </>
  );
}
