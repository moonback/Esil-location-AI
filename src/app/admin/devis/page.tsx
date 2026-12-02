import Link from "next/link";
import { Eye } from "lucide-react";
import { SalesWipe } from "@/components/admin/wipe-button";
import { AdminHeader, DataTable, Pagination, Panel, pageRange, queryHref, readPage, readString, searchTerm, ADMIN_PAGE_SIZE } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { Button } from "@/components/ui/button";
import { frDate } from "@/lib/email/templates";
import { quoteStatus } from "@/lib/labels";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database";

export const metadata = { title: "Devis" };

export default async function AdminQuotesPage({ searchParams }: PageProps<"/admin/devis">) {
  const params = await searchParams;
  const q = readString(params.q);
  const status = readString(params.statut);
  const page = readPage(params.page);
  const db = await createClient();

  let query = db
    .from("quotes")
    .select("id, quote_number, status, total_cents, issue_date, valid_until, quote_requests!inner(first_name, last_name, request_number), rentals(id)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(...pageRange(page));
  if (status && status in quoteStatus) query = query.eq("status", status as Enums<"quote_status">);
  if (q) query = query.ilike("quote_number", `%${searchTerm(q)}%`);
  const { data: quotes, count } = await query;

  return (
    <>
      <AdminHeader title="Gestion des devis" description="Les devis se créent depuis une demande." actions={<><SalesWipe /><Button asChild variant="outline"><Link href="/admin/demandes">Voir les demandes</Link></Button></>} />
      <Panel>
        <form className="mb-4 flex flex-wrap gap-2" action="/admin/devis">
          <label htmlFor="q-q" className="sr-only">Rechercher par numéro de devis</label>
          <input id="q-q" name="q" defaultValue={q} placeholder="Numéro de devis…" className="border-input h-11 min-w-56 flex-1 rounded-lg border border-[#e4ded2] bg-[#fffefa] px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-[#c7a45b]/30" />
          <label htmlFor="q-st" className="sr-only">Statut</label>
          <select id="q-st" name="statut" defaultValue={status ?? ""} className="border-input h-11 rounded-lg border border-[#e4ded2] bg-[#fffefa] px-3 text-sm shadow-sm">
            <option value="">Tous statuts</option>
            {Object.entries(quoteStatus).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <Button type="submit" variant="dark">Filtrer</Button>
        </form>
        <DataTable head={["N° devis", "Client", "Date", "Validité", "Statut", "Total", "Actions"]} empty={quotes?.length ? undefined : "Aucun devis ne correspond."}>
          {(quotes ?? []).map((qt) => (
            <tr key={qt.id}>
              <td className="font-semibold text-[#29261f]">{qt.quote_number}</td>
              <td>{qt.quote_requests.first_name} {qt.quote_requests.last_name}</td>
              <td className="whitespace-nowrap">{frDate(qt.issue_date)}</td>
              <td className="whitespace-nowrap">{frDate(qt.valid_until)}</td>
              <td>
                <StatusBadge kind="quote" status={qt.status} />
                {qt.status === "accepted" && !qt.rentals && <span className="text-brass-deep ml-2 text-xs font-medium">À confirmer</span>}
              </td>
              <td className="font-semibold whitespace-nowrap">{formatEuros(qt.total_cents)}</td>
              <td><Button asChild size="sm"><Link href={`/admin/devis/${qt.id}`}><Eye /> Ouvrir</Link></Button></td>
            </tr>
          ))}
        </DataTable>
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE)} href={(p) => queryHref("/admin/devis", { q, statut: status, page: p })} />
      </Panel>
    </>
  );
}
