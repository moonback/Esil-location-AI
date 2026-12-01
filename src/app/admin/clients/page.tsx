import Link from "next/link";
import { AdminHeader, DataTable, Pagination, Panel, pageRange, queryHref, readPage, readString, searchTerm, ADMIN_PAGE_SIZE } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { frDate } from "@/lib/email/templates";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Clients" };

export default async function AdminClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  const params = await searchParams;
  const q = readString(params.q);
  const page = readPage(params.page);
  const db = await createClient();
  let query = db
    .from("profiles")
    .select("id, first_name, last_name, email, phone, company, role, created_at, quote_requests(count)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(...pageRange(page));
  if (q) {
    const t = searchTerm(q);
    query = query.or(`email.ilike.%${t}%,last_name.ilike.%${t}%,first_name.ilike.%${t}%,company.ilike.%${t}%`);
  }
  const { data: clients, count } = await query;

  return (
    <>
      <AdminHeader title="Clients" description="Comptes clients inscrits. Les demandes sans compte restent visibles dans « Demandes »." />
      <Panel title="Répertoire clients" description="Retrouvez les comptes, leurs coordonnées et le volume de demandes associé.">
        <form className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-muted/20 p-3" action="/admin/clients">
          <label htmlFor="c-q" className="sr-only">Rechercher</label>
          <input id="c-q" name="q" defaultValue={q} placeholder="Nom, email, société…" className="border-input h-10 min-w-56 flex-1 rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-brass focus:ring-2 focus:ring-brass/20" />
          <Button type="submit" variant="dark">Rechercher</Button>
        </form>
        <DataTable head={["Client", "Email", "Téléphone", "Société", "Demandes", "Inscrit le"]} empty={clients?.length ? undefined : "Aucun client."}>
          {(clients ?? []).map((c) => (
            <tr key={c.id}>
              <td className="font-medium">
                <Link href={`/admin/clients/${c.id}`} className="hover:underline">{[c.first_name, c.last_name].filter(Boolean).join(" ") || "—"}</Link>
                {c.role === "admin" && <span className="bg-ink text-brass ml-2 rounded px-1.5 py-0.5 text-[10px]">Admin</span>}
              </td>
              <td>{c.email}</td>
              <td>{c.phone ?? "—"}</td>
              <td>{c.company ?? "—"}</td>
              <td>{c.quote_requests[0]?.count ?? 0}</td>
              <td className="whitespace-nowrap">{frDate(c.created_at.slice(0, 10))}</td>
            </tr>
          ))}
        </DataTable>
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE)} href={(p) => queryHref("/admin/clients", { q, page: p })} />
      </Panel>
    </>
  );
}
