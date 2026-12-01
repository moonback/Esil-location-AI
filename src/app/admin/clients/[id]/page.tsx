import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { frDate } from "@/lib/email/templates";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Fiche client" };

export default async function AdminClientPage({ params }: PageProps<"/admin/clients/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const { data: client } = await db.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();
  // Account requests plus guest requests sent earlier with the same address.
  const [{ data: requests }, { data: rentals }] = await Promise.all([
    db
      .from("quote_requests")
      .select("id, request_number, status, event_type, start_date, end_date, estimated_total_cents, created_at")
      .or(`user_id.eq.${client.id},email.eq."${client.email.toLowerCase()}"`)
      .order("created_at", { ascending: false }),
    db
      .from("rentals")
      .select("id, rental_number, status, start_date, end_date, quote_requests!inner(user_id, email)")
      .or(`user_id.eq.${client.id},email.eq."${client.email.toLowerCase()}"`, { referencedTable: "quote_requests" })
      .order("start_date", { ascending: false }),
  ]);

  return (
    <>
      <AdminHeader title={[client.first_name, client.last_name].filter(Boolean).join(" ") || client.email} description={`Client depuis le ${frDate(client.created_at.slice(0, 10))}`} />
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(18rem,20rem)_minmax(0,1fr)]">
        <Panel title="Profil" description="Coordonnées et informations du compte.">
          <dl className="space-y-0 divide-y divide-border/70 text-sm">
            <div className="grid gap-1 py-3 sm:grid-cols-[6rem_1fr] sm:gap-3"><dt className="text-muted-foreground">Email</dt><dd><a href={`mailto:${client.email}`} className="hover:underline">{client.email}</a></dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[6rem_1fr] sm:gap-3"><dt className="text-muted-foreground">Téléphone</dt><dd>{client.phone ?? "—"}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[6rem_1fr] sm:gap-3"><dt className="text-muted-foreground">Société</dt><dd>{client.company ?? "—"}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[6rem_1fr] sm:gap-3"><dt className="text-muted-foreground">Adresse</dt><dd>{client.address ?? "—"}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[6rem_1fr] sm:gap-3"><dt className="text-muted-foreground">Rôle</dt><dd>{client.role === "admin" ? "Administrateur" : "Client"}</dd></div>
          </dl>
        </Panel>
        <div className="space-y-6">
          <Panel title="Historique des demandes" description="Toutes les demandes associées à cette adresse e-mail, y compris celles envoyées sans compte.">
            <DataTable head={["Numéro", "Événement", "Période", "Estimation", "Statut"]} empty={requests?.length ? undefined : "Aucune demande."}>
              {(requests ?? []).map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/admin/demandes/${r.id}`} className="font-medium hover:underline">{r.request_number}</Link></td>
                  <td>{r.event_type}</td>
                  <td className="whitespace-nowrap">{frDate(r.start_date)} → {frDate(r.end_date)}</td>
                  <td>{formatEuros(r.estimated_total_cents)}</td>
                  <td><StatusBadge kind="request" status={r.status} /></td>
                </tr>
              ))}
            </DataTable>
          </Panel>
          <Panel title="Historique des locations" description="Locations confirmées et opérations associées au client.">
            <DataTable head={["Numéro", "Départ", "Retour", "Statut"]} empty={rentals?.length ? undefined : "Aucune location."}>
              {(rentals ?? []).map((l) => (
                <tr key={l.id}>
                  <td><Link href={`/admin/locations/${l.id}`} className="font-medium hover:underline">{l.rental_number}</Link></td>
                  <td>{frDate(l.start_date)}</td>
                  <td>{frDate(l.end_date)}</td>
                  <td><StatusBadge kind="rental" status={l.status} /></td>
                </tr>
              ))}
            </DataTable>
          </Panel>
        </div>
      </div>
    </>
  );
}
