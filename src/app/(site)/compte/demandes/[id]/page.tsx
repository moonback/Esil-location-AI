import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/product/status-badge";
import { requireUser } from "@/lib/auth";
import { DEPOT_PICKUP, frDate, logisticsDetails } from "@/lib/email/templates";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Détail de la demande", robots: { index: false } };

export default async function MyRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/compte/demandes/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  // RLS limits this to the signed-in customer's own requests and non-draft quotes.
  const { data: r } = await supabase
    .from("quote_requests")
    .select("*, quote_items(*), quotes(id, quote_number, status, total_cents, valid_until, public_token)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();

  return (
    <article className="space-y-10 rounded-lg border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-3xl">Demande {r.request_number}</h2>
        <StatusBadge kind="request" status={r.status} />
      </div>
      <dl className="grid gap-6 border-y py-6 text-sm sm:grid-cols-3">
        <div><dt className="text-muted-foreground">Période</dt><dd>du {frDate(r.start_date)} au {frDate(r.end_date)}</dd></div>
        <div><dt className="text-muted-foreground">Événement</dt><dd>{r.event_type}</dd></div>
        <div><dt className="text-muted-foreground">Adresse</dt><dd>{r.event_address}</dd></div>
        {r.delivery_mode === "pickup" ? <div><dt className="text-muted-foreground">Retrait</dt><dd>{DEPOT_PICKUP}</dd></div> : r.delivery_address && <div><dt className="text-muted-foreground">Livraison</dt><dd>{r.delivery_address}</dd></div>}
        {logisticsDetails(r).length > 0 && <div className="sm:col-span-2"><dt className="text-muted-foreground">Logistique</dt><dd>{logisticsDetails(r).join(" · ")}</dd></div>}
        {r.comment && <div className="sm:col-span-2"><dt className="text-muted-foreground">Commentaire</dt><dd className="whitespace-pre-line">{r.comment}</dd></div>}
      </dl>

      <section>
        <h3 className="mb-4 text-xl">Matériel demandé</h3>
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left"><th className="py-2 font-medium">Produit</th><th className="py-2 text-right font-medium">Qté</th><th className="py-2 text-right font-medium">Estimation</th></tr></thead>
          <tbody>
            {r.quote_items.map((i) => (
              <tr key={i.id} className="border-b"><td className="py-2">{i.product_name}</td><td className="py-2 text-right">{i.quantity}</td><td className="py-2 text-right">{formatEuros(i.line_total_cents ?? 0)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><th colSpan={2} className="py-3 text-left">Total estimatif TTC</th><td className="py-3 text-right font-medium">{formatEuros(r.estimated_total_cents)}</td></tr></tfoot>
        </table>
      </section>

      <section>
        <h3 className="mb-4 text-xl">Devis</h3>
        {r.quotes.length === 0 ? (
          <p className="text-muted-foreground text-sm">Votre demande est en cours d&apos;étude : le devis apparaîtra ici dès son envoi.</p>
        ) : (
          <ul className="divide-y border-y">
            {r.quotes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-medium">{q.quote_number} — {formatEuros(q.total_cents)}</p>
                  <p className="text-muted-foreground text-sm">Valable jusqu&apos;au {frDate(q.valid_until)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge kind="quote" status={q.status} />
                  <Button asChild size="sm" variant="outline"><Link href={`/devis/${q.public_token}`}>Consulter</Link></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
