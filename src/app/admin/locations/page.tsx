import Link from "next/link";
import { SalesWipe } from "@/components/admin/wipe-button";
import { AdminHeader, DataTable, Pagination, Panel, pageRange, queryHref, readPage, readString, ADMIN_PAGE_SIZE } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { Button } from "@/components/ui/button";
import { frDate } from "@/lib/email/templates";
import { rentalStatus } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database";

export const metadata = { title: "Locations" };

export default async function AdminRentalsPage({ searchParams }: PageProps<"/admin/locations">) {
  const params = await searchParams;
  const status = readString(params.statut);
  const page = readPage(params.page);
  const db = await createClient();

  let query = db
    .from("rentals")
    .select("id, rental_number, status, start_date, end_date, quote_requests(first_name, last_name, event_type), rental_items(quantity)", { count: "exact" })
    .order("start_date", { ascending: true })
    .range(...pageRange(page));
  if (status && status in rentalStatus) query = query.eq("status", status as Enums<"rental_status">);
  else if (!status) query = query.in("status", ["confirmed", "preparing", "delivered", "returned"]);
  const { data: rentals, count } = await query;

  return (
    <>
      <AdminHeader title="Gestion des locations" description={status ? undefined : "Locations actives et à clôturer, par date de départ."} actions={<SalesWipe />} />
      <Panel title="Suivi opérationnel" description="Consultez les locations confirmées et suivez leur avancement jusqu’au retour du matériel.">
        <form className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-muted/20 p-3" action="/admin/locations">
          <label htmlFor="l-st" className="sr-only">Statut</label>
          <select id="l-st" name="statut" defaultValue={status ?? ""} className="border-input h-10 min-w-44 rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition focus:border-brass focus:ring-2 focus:ring-brass/20">
            <option value="">Actives</option>
            {Object.entries(rentalStatus).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <Button type="submit" variant="dark">Filtrer</Button>
        </form>
        <DataTable head={["N° location", "Client", "Départ", "Retour", "Articles", "Statut"]} empty={rentals?.length ? undefined : "Aucune location."}>
          {(rentals ?? []).map((l) => (
            <tr key={l.id}>
              <td><Link href={`/admin/locations/${l.id}`} className="font-medium hover:underline">{l.rental_number}</Link></td>
              <td>{l.quote_requests?.first_name} {l.quote_requests?.last_name}<br /><span className="text-muted-foreground text-xs">{l.quote_requests?.event_type}</span></td>
              <td className="whitespace-nowrap">{frDate(l.start_date)}</td>
              <td className="whitespace-nowrap">{frDate(l.end_date)}</td>
              <td>{l.rental_items.reduce((n, i) => n + i.quantity, 0)}</td>
              <td><StatusBadge kind="rental" status={l.status} /></td>
            </tr>
          ))}
        </DataTable>
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE)} href={(p) => queryHref("/admin/locations", { statut: status, page: p })} />
      </Panel>
    </>
  );
}
