import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { updateRentalStatus } from "@/app/actions/admin-ops";
import { ActionButton } from "@/components/admin/action-button";
import { AuditTrail } from "@/components/admin/audit-trail";
import { RentalDetailsForm, RentalItemQuantity } from "@/components/admin/rental-forms";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { Button } from "@/components/ui/button";
import { DEPOT_PICKUP, frDate, logisticsDetails } from "@/lib/email/templates";
import { rentalNextStatuses, rentalStatus } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Location" };

const STEP_LABELS: Record<string, string> = {
  preparing: "Passer en préparation",
  delivered: "Marquer comme livrée",
  returned: "Enregistrer le retour",
  closed: "Clôturer la location",
  confirmed: "Revenir à « confirmée »",
  cancelled: "Annuler la location",
};

export default async function AdminRentalPage({ params }: PageProps<"/admin/locations/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const [{ data: rental }, { data: moves }] = await Promise.all([
    db
      .from("rentals")
      .select("*, rental_items(id, quantity, product_id, products(name, stock_quantity)), quote_requests(id, request_number, first_name, last_name, email, phone, event_type, delivery_time, return_time, access_floor, access_lift, access_easy, access_wide_door, access_stairs), quotes(id, quote_number)")
      .eq("id", id)
      .maybeSingle(),
    db.from("stock_movements").select("id, reason, quantity_delta, created_at, products(name)").eq("rental_id", id).order("created_at"),
  ]);
  if (!rental) notFound();
  const editable = ["confirmed", "preparing"].includes(rental.status);
  const r = rental.quote_requests;

  return (
    <>
      <AdminHeader
        title={`Location ${rental.rental_number}`}
        description={`du ${frDate(rental.start_date)} au ${frDate(rental.end_date)}`}
        actions={rentalNextStatuses[rental.status].map((next) => (
          <ActionButton
            key={next}
            variant={next === "cancelled" ? "ghost" : next === "confirmed" ? "outline" : "default"}
            action={updateRentalStatus.bind(null, rental.id, next)}
            confirm={next === "cancelled" ? { title: "Annuler la location ?", description: "Le matériel est libéré sur la période. Une location annulée ne peut pas être réactivée.", label: "Annuler la location" } : undefined}
          >
            {STEP_LABELS[next]}
          </ActionButton>
        ))}
      />

      <ol aria-label="Étapes de la location" className="mb-7 flex flex-wrap gap-2.5 text-xs">
        {(["confirmed", "preparing", "delivered", "returned", "closed"] as const).map((step) => {
          const order = ["confirmed", "preparing", "delivered", "returned", "closed"];
          const done = rental.status !== "cancelled" && order.indexOf(rental.status) >= order.indexOf(step);
          return (
            <li key={step} className={done ? "bg-brass text-ink rounded-full px-3 py-1 font-semibold" : "bg-muted text-muted-foreground rounded-full px-3 py-1"}>
              {rentalStatus[step].label}
            </li>
          );
        })}
        {rental.status === "cancelled" && <li><StatusBadge kind="rental" status="cancelled" /></li>}
      </ol>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
        <div className="space-y-6">
          <Panel title="Matériel loué" description="Articles et quantités engagés sur cette période.">
            <DataTable head={["Produit", "Quantité", "Stock total"]}>
              {rental.rental_items.map((item) => (
                <tr key={item.id}>
                  <td><Link href={`/admin/produits/${item.product_id}`} className="hover:underline">{item.products?.name}</Link></td>
                  <td>{editable ? <RentalItemQuantity itemId={item.id} quantity={item.quantity} label={item.products?.name ?? ""} /> : item.quantity}</td>
                  <td>{item.products?.stock_quantity}</td>
                </tr>
              ))}
            </DataTable>
            {editable && <p className="text-muted-foreground mt-3 text-xs">Toute augmentation de quantité ou modification de dates est revérifiée contre le stock engagé sur la période.</p>}
          </Panel>
          <Panel title="Détails" description="Informations logistiques et consignes de livraison.">
            {rental.delivery_mode === "pickup" && <p className="mb-4 rounded-xl bg-[#f8f6f1] p-3 text-sm font-medium">{DEPOT_PICKUP}</p>}
            {r && logisticsDetails({ ...r, delivery_mode: rental.delivery_mode }).length > 0 && <p className="text-muted-foreground mb-4 text-sm">{logisticsDetails({ ...r, delivery_mode: rental.delivery_mode }).join(" · ")}</p>}
            <RentalDetailsForm id={rental.id} datesEditable={editable} defaults={{ start_date: rental.start_date, end_date: rental.end_date, delivery_address: rental.delivery_address ?? "", notes: rental.notes ?? "" }} />
          </Panel>
          <Panel title="Mouvements de matériel" description="Traçabilité des sorties et retours de stock.">
            <DataTable head={["Date", "Produit", "Mouvement"]} empty={moves?.length ? undefined : "Aucun mouvement : enregistré à la livraison et au retour."}>
              {(moves ?? []).map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{new Date(m.created_at).toLocaleString("fr-FR")}</td>
                  <td>{m.products?.name}</td>
                  <td>{m.reason === "rental_out" ? `Sortie (${m.quantity_delta})` : `Retour (+${m.quantity_delta})`}</td>
                </tr>
              ))}
            </DataTable>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Statut" description="Progression opérationnelle de la location.">
            <StatusBadge kind="rental" status={rental.status} />
            <dl className="mt-3 space-y-1 text-sm">
              {rental.prepared_at && <div className="flex justify-between"><dt className="text-muted-foreground">Préparée</dt><dd>{new Date(rental.prepared_at).toLocaleString("fr-FR")}</dd></div>}
              {rental.delivered_at && <div className="flex justify-between"><dt className="text-muted-foreground">Livrée</dt><dd>{new Date(rental.delivered_at).toLocaleString("fr-FR")}</dd></div>}
              {rental.returned_at && <div className="flex justify-between"><dt className="text-muted-foreground">Retournée</dt><dd>{new Date(rental.returned_at).toLocaleString("fr-FR")}</dd></div>}
              {rental.closed_at && <div className="flex justify-between"><dt className="text-muted-foreground">Clôturée</dt><dd>{new Date(rental.closed_at).toLocaleString("fr-FR")}</dd></div>}
            </dl>
          </Panel>
          {r && (
            <Panel title="Client" description="Coordonnées et documents liés à cette location.">
              <p className="text-sm">{r.first_name} {r.last_name}<br />{r.email}<br />{r.phone}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline"><Link href={`/admin/demandes/${r.id}`}>Demande {r.request_number}</Link></Button>
                {rental.quotes && <Button asChild size="sm" variant="outline"><Link href={`/admin/devis/${rental.quotes.id}`}>Devis {rental.quotes.quote_number}</Link></Button>}
              </div>
            </Panel>
          )}
          <Panel title="Historique"><AuditTrail table="rentals" recordId={rental.id} /></Panel>
        </div>
      </div>
    </>
  );
}
