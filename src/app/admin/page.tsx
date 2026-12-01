import Link from "next/link";
import { format, startOfMonth, subMonths } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarCheck, CalendarClock, FileText, FolderTree, Hourglass, ListChecks, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DonutChart, LineChart } from "@/components/admin/charts";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { StatusBadge } from "@/components/product/status-badge";
import { StatCard } from "@/components/site/stat-card";
import { frDate } from "@/lib/email/templates";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

const count = (r: { count: number | null }) => r.count ?? 0;

const STATUS_GROUPS = [
  { label: "En attente", statuses: ["pending", "in_review"], color: "#c9a24b" },
  { label: "Devis envoyés", statuses: ["quoted"], color: "#4f6d8a" },
  { label: "Acceptées / confirmées", statuses: ["accepted", "confirmed"], color: "#3d7a46" },
  { label: "Refusées / annulées", statuses: ["declined", "rejected", "cancelled"], color: "#9a948a" },
] as const;

export default async function AdminDashboard() {
  const db = await createClient();
  const since = startOfMonth(subMonths(new Date(), 5));
  const head = { count: "exact" as const, head: true };
  const [products, categories, requests, pending, quotesSent, confirmed, ongoing, recent, monthly] = await Promise.all([
    db.from("products").select("id", head),
    db.from("categories").select("id", head),
    db.from("quote_requests").select("id", head),
    db.from("quote_requests").select("id", head).in("status", ["pending", "in_review"]),
    db.from("quotes").select("id", head).eq("status", "sent"),
    db.from("rentals").select("id", head).in("status", ["confirmed", "preparing"]),
    db.from("rentals").select("id", head).eq("status", "delivered"),
    db.from("quote_requests").select("id, request_number, first_name, last_name, status, created_at, estimated_total_cents").order("created_at", { ascending: false }).limit(6),
    db.from("quote_requests").select("created_at, status").gte("created_at", since.toISOString()),
  ]);

  const months = Array.from({ length: 6 }, (_, i) => startOfMonth(subMonths(new Date(), 5 - i)));
  const rows = monthly.data ?? [];
  const points = months.map((m) => ({
    label: format(m, "MMM", { locale: fr }),
    value: rows.filter((r) => format(new Date(r.created_at), "yyyy-MM") === format(m, "yyyy-MM")).length,
  }));
  const slices = STATUS_GROUPS.map((g) => ({
    label: g.label,
    color: g.color,
    value: rows.filter((r) => (g.statuses as readonly string[]).includes(r.status)).length,
  }));

  return (
    <>
      <AdminHeader title="Tableau de bord" description="Vue d'ensemble de l'activité." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Package className="size-6" />} label="Produits" value={count(products)} />
        <StatCard icon={<FolderTree className="size-6" />} label="Catégories" value={count(categories)} />
        <StatCard icon={<ListChecks className="size-6" />} label="Demandes reçues" value={count(requests)} />
        <StatCard icon={<Hourglass className="size-6" />} label="Demandes en attente" value={count(pending)} />
        <StatCard icon={<FileText className="size-6" />} label="Devis envoyés (en attente de réponse)" value={count(quotesSent)} />
        <StatCard icon={<CalendarCheck className="size-6" />} label="Locations confirmées" value={count(confirmed)} />
        <StatCard icon={<CalendarClock className="size-6" />} label="Locations en cours" value={count(ongoing)} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Évolution des demandes (6 derniers mois)">
          <LineChart points={points} caption="Nombre de demandes de devis par mois sur les six derniers mois" />
        </Panel>
        <Panel title="Répartition par statut (6 derniers mois)">
          <DonutChart slices={slices} caption="Répartition des demandes par statut" />
        </Panel>
      </div>

      <Panel title="Dernières demandes" className="mt-6" actions={<Button asChild size="sm"><Link href="/admin/demandes">Voir toutes les demandes</Link></Button>}>
        <DataTable head={["Numéro", "Client", "Date", "Estimation", "Statut"]} empty={recent.data?.length ? undefined : "Aucune demande pour le moment."}>
          {(recent.data ?? []).map((r) => (
            <tr key={r.id}>
              <td><Link href={`/admin/demandes/${r.id}`} className="font-medium hover:underline">{r.request_number}</Link></td>
              <td>{r.first_name} {r.last_name}</td>
              <td className="whitespace-nowrap">{frDate(r.created_at.slice(0, 10))}</td>
              <td>{formatEuros(r.estimated_total_cents)}</td>
              <td><StatusBadge kind="request" status={r.status} /></td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </>
  );
}
