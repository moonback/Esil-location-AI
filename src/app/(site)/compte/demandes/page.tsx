import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/product/status-badge";
import { requireUser } from "@/lib/auth";
import { frDate } from "@/lib/email/templates";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mes demandes", robots: { index: false } };

export default async function MyRequestsPage() {
  const { user } = await requireUser("/compte/demandes");
  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("quote_requests")
    .select("id, request_number, status, event_type, start_date, end_date, estimated_total_cents, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <section className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.035)] sm:p-6">
      <h1 className="mb-6 text-3xl">Mes demandes de devis</h1>
      {!requests?.length ? (
        <p className="text-muted-foreground">Aucune demande pour le moment.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e9e4da] bg-[#f7f5ef] text-left text-[#756f64]">
                <th className="whitespace-nowrap px-3 py-3.5 text-[0.65rem] font-semibold uppercase tracking-[0.1em]">Numéro</th>
                <th className="py-2 font-medium">Événement</th>
                <th className="py-2 font-medium">Période</th>
                <th className="py-2 text-right font-medium">Estimation TTC</th>
                <th className="py-2 text-right font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-b border-[#f0ece4] transition-colors hover:bg-[#faf8f3]">
                  <td className="px-3 py-3.5"><Link href={`/compte/demandes/${r.id}`} className="font-medium underline-offset-4 hover:underline">{r.request_number}</Link></td>
                  <td className="py-3">{r.event_type}</td>
                  <td className="whitespace-nowrap px-3 py-3.5">{frDate(r.start_date)} → {frDate(r.end_date)}</td>
                  <td className="px-3 py-3.5 text-right">{formatEuros(r.estimated_total_cents)}</td>
                  <td className="py-3 text-right"><StatusBadge kind="request" status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
