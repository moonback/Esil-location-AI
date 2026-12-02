import Link from "next/link";
import { SalesWipe } from "@/components/admin/wipe-button";
import { AdminHeader, DataTable, Pagination, Panel, pageRange, queryHref, readPage, readString, searchTerm, ADMIN_PAGE_SIZE } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { Button } from "@/components/ui/button";
import { frDate } from "@/lib/email/templates";
import { requestStatus } from "@/lib/labels";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database";

export const metadata = { title: "Demandes" };

export default async function AdminRequestsPage({ searchParams }: PageProps<"/admin/demandes">) {
  const params = await searchParams;
  const q = readString(params.q);
  const status = readString(params.statut);
  const page = readPage(params.page);
  const db = await createClient();

  let query = db
    .from("quote_requests")
    .select("id, request_number, first_name, last_name, email, event_type, start_date, end_date, estimated_total_cents, status, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(...pageRange(page));
  if (status && status in requestStatus) query = query.eq("status", status as Enums<"quote_request_status">);
  if (q) {
    const t = searchTerm(q);
    query = query.or(`request_number.ilike.%${t}%,last_name.ilike.%${t}%,first_name.ilike.%${t}%,email.ilike.%${t}%`);
  }
  const { data: requests, count } = await query;

  return (
    <>
      <AdminHeader title="Demandes de devis" description={`${count ?? 0} demande(s)`} actions={<SalesWipe />} />
      <Panel>
        <form className="mb-4 flex flex-wrap gap-2" action="/admin/demandes">
          <label htmlFor="r-q" className="sr-only">Rechercher</label>
          <input id="r-q" name="q" defaultValue={q} placeholder="Numéro, nom, email…" className="border-input h-11 min-w-56 flex-1 rounded-lg border border-[#e4ded2] bg-[#fffefa] px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-[#c7a45b]/30" />
          <label htmlFor="r-st" className="sr-only">Statut</label>
          <select id="r-st" name="statut" defaultValue={status ?? ""} className="border-input h-11 rounded-lg border border-[#e4ded2] bg-[#fffefa] px-3 text-sm shadow-sm">
            <option value="">Tous statuts</option>
            {Object.entries(requestStatus).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <Button type="submit" variant="dark">Filtrer</Button>
        </form>
        <DataTable head={["Numéro", "Client", "Événement", "Période", "Estimation", "Reçue le", "Statut"]} empty={requests?.length ? undefined : "Aucune demande ne correspond."}>
          {(requests ?? []).map((r) => (
            <tr key={r.id}>
              <td><Link href={`/admin/demandes/${r.id}`} className="font-semibold text-[#29261f] transition-colors hover:text-[#806126]">{r.request_number}</Link></td>
              <td>{r.first_name} {r.last_name}<br /><span className="text-muted-foreground text-xs">{r.email}</span></td>
              <td>{r.event_type}</td>
              <td className="whitespace-nowrap">{frDate(r.start_date)} → {frDate(r.end_date)}</td>
              <td>{formatEuros(r.estimated_total_cents)}</td>
              <td className="whitespace-nowrap">{frDate(r.created_at.slice(0, 10))}</td>
              <td><StatusBadge kind="request" status={r.status} /></td>
            </tr>
          ))}
        </DataTable>
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE)} href={(p) => queryHref("/admin/demandes", { q, statut: status, page: p })} />
      </Panel>
    </>
  );
}
