import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, FileText, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/product/status-badge";
import { requireUser } from "@/lib/auth";
import { frDate } from "@/lib/email/templates";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/site/stat-card";
import { CartStat } from "./cart-stat";

export const metadata: Metadata = { title: "Mon tableau de bord", robots: { index: false } };

export default async function AccountDashboard() {
  const { user } = await requireUser();
  const supabase = await createClient();
  const [{ data: requests, count }, { data: pendingQuotes }, { count: confirmed }] = await Promise.all([
    supabase
      .from("quote_requests")
      .select("id, request_number, status, start_date, end_date, created_at", { count: "exact" })
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("quotes").select("id, quote_number, total_cents, valid_until, public_token").eq("user_id", user.id).eq("status", "sent"),
    supabase.from("quote_requests").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "confirmed"),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl">Mon tableau de bord</h1>
      <section aria-label="En bref" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CartStat />
        <StatCard icon={<ListChecks className="size-6" />} label="Demandes envoyées" value={count ?? 0} />
        <StatCard icon={<FileText className="size-6" />} label="Devis à valider" value={pendingQuotes?.length ?? 0} />
        <StatCard icon={<CalendarCheck className="size-6" />} label="Locations confirmées" value={confirmed ?? 0} />
      </section>

      {pendingQuotes && pendingQuotes.length > 0 && (
        <section aria-labelledby="pending-title" className="border-l-brass rounded-lg border border-l-4 bg-white p-5">
          <h2 id="pending-title" className="mb-3 text-xl">Devis en attente de votre réponse</h2>
          <ul className="divide-y">
            {pendingQuotes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                <p>
                  <span className="font-medium">{q.quote_number}</span> — {formatEuros(q.total_cents)}
                  <span className="text-muted-foreground text-sm"> · valable jusqu&apos;au {frDate(q.valid_until)}</span>
                </p>
                <Button asChild size="sm"><Link href={`/devis/${q.public_token}`}>Consulter et répondre</Link></Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="latest-title" className="rounded-lg border bg-white p-5">
        <h2 id="latest-title" className="mb-3 text-xl">Mes dernières demandes</h2>
        {requests && requests.length > 0 ? (
          <ul className="divide-y">
            {requests.map((r) => (
              <li key={r.id}>
                <Link href={`/compte/demandes/${r.id}`} className="hover:bg-muted flex flex-wrap items-center justify-between gap-3 rounded-md px-2 py-3">
                  <span className="font-medium">#{r.request_number}</span>
                  <StatusBadge kind="request" status={r.status} />
                  <span className="text-muted-foreground text-sm">{frDate(r.created_at.slice(0, 10))}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div>
            <p className="text-muted-foreground">Vous n&apos;avez pas encore envoyé de demande.</p>
            <Button asChild className="mt-4"><Link href="/catalogue">Découvrir notre catalogue</Link></Button>
          </div>
        )}
        <p className="mt-4 text-right text-sm">
          <Link href="/compte/demandes" className="hover:text-brass-deep inline-flex items-center gap-1">Voir toutes mes demandes <ArrowRight className="size-4" /></Link>
        </p>
      </section>
    </div>
  );
}
