import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, CalendarDays, FileText, ListChecks, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/product/status-badge";
import { requireUser } from "@/lib/auth";
import { frDate } from "@/lib/email/templates";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/site/stat-card";
import { CartStat } from "./cart-stat";

export const metadata: Metadata = { title: "Mon tableau de bord", robots: { index: false } };

const card = "rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.035)] sm:p-6";
const tileLink = "block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[#c7a45b] focus-visible:ring-offset-2";

/** Whole days from `from` to `to`, both "YYYY-MM-DD". */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from)) / 86_400_000);
const inDays = (n: number) => (n <= 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`);

export default async function AccountDashboard() {
  const { user, profile } = await requireUser();
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  const [{ data: requests, count }, { data: pendingQuotes }, { count: confirmed }, { data: upcoming }] = await Promise.all([
    supabase
      .from("quote_requests")
      .select("id, request_number, status, start_date, end_date, created_at", { count: "exact" })
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("quotes")
      .select("id, quote_number, total_cents, valid_until, public_token")
      .eq("user_id", user.id)
      .eq("status", "sent")
      .order("valid_until", { ascending: true }),
    supabase.from("quote_requests").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "confirmed"),
    supabase
      .from("quote_requests")
      .select("id, request_number, start_date, end_date")
      .eq("user_id", user.id)
      .eq("status", "confirmed")
      .gte("end_date", today)
      .order("start_date", { ascending: true })
      .limit(1),
  ]);
  const next = upcoming?.[0];
  const quotes = pendingQuotes ?? [];

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-[#e9e4da] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[#9a8968]">
            {profile.first_name ? `Bonjour ${profile.first_name}` : "ESIL-LOCATION / Espace client"}
          </p>
          <h1 className="text-[2rem] leading-tight tracking-[-0.035em] sm:text-[2.4rem]">Mon tableau de bord</h1>
          <p className="mt-2 text-sm text-[#777166]">Retrouvez vos demandes, devis et locations au même endroit.</p>
        </div>
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link href="/catalogue"><Plus data-icon="inline-start" aria-hidden />Nouvelle demande</Link>
        </Button>
      </header>

      {(quotes.length > 0 || next) && (
        <div className="grid gap-4 xl:grid-cols-2">
          {quotes.length > 0 && (
            <section aria-labelledby="pending-title" className={`${card} border-l-4 border-l-[#c7a45b]`}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="pending-title" className="text-xl">À valider</h2>
                <span className="rounded-full bg-[#f7f3e9] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#806126]">
                  {quotes.length} devis
                </span>
              </div>
              <ul className="divide-y divide-[#efeae0]">
                {quotes.map((q) => {
                  const left = daysBetween(today, q.valid_until);
                  return (
                    <li key={q.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p>
                          <span className="font-medium">{q.quote_number}</span>
                          <span className="font-heading ml-2 font-semibold tabular-nums">{formatEuros(q.total_cents)}</span>
                        </p>
                        <p className={`text-sm ${left <= 3 ? "font-medium text-[#a1431f]" : "text-[#777166]"}`}>
                          {left < 0 ? `Expiré le ${frDate(q.valid_until)}` : `Expire ${inDays(left)} · ${frDate(q.valid_until)}`}
                        </p>
                      </div>
                      <Button asChild size="sm" className="shrink-0">
                        <Link href={`/devis/${q.public_token}`}>Consulter et répondre</Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {next && (
            <section aria-labelledby="next-title" className={`${card} bg-ink text-paper border-transparent`}>
              <p className="mb-2 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[#c7a45b]">Prochaine location</p>
              <h2 id="next-title" className="text-xl">
                {next.start_date <= today ? "En cours" : `Débute ${inDays(daysBetween(today, next.start_date))}`}
              </h2>
              <p className="text-paper/75 mt-3 flex items-center gap-2 text-sm">
                <CalendarDays className="size-4 shrink-0 text-[#c7a45b]" aria-hidden />
                Du {frDate(next.start_date)} au {frDate(next.end_date)}
              </p>
              <Button asChild variant="light" size="sm" className="mt-5">
                <Link href={`/compte/demandes/${next.id}`}>Voir la demande #{next.request_number}<ArrowRight data-icon="inline-end" aria-hidden /></Link>
              </Button>
            </section>
          )}
        </div>
      )}

      <section aria-label="En bref" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CartStat className={tileLink} />
        <Link href="/compte/demandes" className={tileLink}>
          <StatCard icon={<ListChecks />} label="Demandes envoyées" value={count ?? 0} />
        </Link>
        <Link href="/compte/devis" className={tileLink}>
          <StatCard icon={<FileText />} label="Devis à valider" value={quotes.length} />
        </Link>
        <Link href="/compte/demandes" className={tileLink}>
          <StatCard icon={<CalendarCheck />} label="Locations confirmées" value={confirmed ?? 0} />
        </Link>
      </section>

      <section aria-labelledby="latest-title" className={card}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="latest-title" className="text-xl">Mes dernières demandes</h2>
          {requests && requests.length > 0 && (
            <Link href="/compte/demandes" className="hover:text-brass-deep inline-flex items-center gap-1 text-sm">
              Tout voir <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        {requests && requests.length > 0 ? (
          <ul className="-mx-3 divide-y divide-[#efeae0]">
            {requests.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/compte/demandes/${r.id}`}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-xl px-3 py-3 transition-colors hover:bg-[#f7f5ef] sm:grid-cols-[7rem_1fr_auto]"
                >
                  <span className="font-medium tabular-nums">#{r.request_number}</span>
                  <span className="col-start-1 row-start-2 text-sm text-[#777166] sm:col-start-2 sm:row-start-1">
                    {r.start_date ? `Du ${frDate(r.start_date)} au ${frDate(r.end_date)}` : `Envoyée le ${frDate(r.created_at.slice(0, 10))}`}
                  </span>
                  <span className="row-span-2 justify-self-end sm:row-span-1"><StatusBadge kind="request" status={r.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-[#e2d9c6] px-6 py-10 text-center">
            <span className="mb-4 grid size-12 place-items-center rounded-full bg-[#f7f3e9] text-[#806126]" aria-hidden>
              <Sparkles className="size-5" />
            </span>
            <p className="font-medium">Aucune demande pour le moment</p>
            <p className="mt-1 max-w-sm text-sm text-[#777166]">
              Ajoutez du matériel à votre panier, choisissez vos dates et recevez un devis personnalisé.
            </p>
            <Button asChild className="mt-5"><Link href="/catalogue">Découvrir notre catalogue</Link></Button>
          </div>
        )}
      </section>
    </div>
  );
}
