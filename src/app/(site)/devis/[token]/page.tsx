import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/product/status-badge";
import { frDate } from "@/lib/email/templates";
import { formatDays, formatEuros, toISODate } from "@/lib/pricing";
import { loadQuoteByToken } from "@/lib/services/quotes";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database";
import { QuoteResponse } from "./quote-response";

export const metadata: Metadata = { title: "Votre devis", robots: { index: false, follow: false } };

export default async function PublicQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!z.uuid().safeParse(token).success) notFound();
  const data = await loadQuoteByToken(await createClient(), token);
  if (!data) notFound();
  const { quote, items, client } = data;
  const status = (quote as typeof quote & { status: Enums<"quote_status"> }).status;
  const expired = quote.valid_until < toISODate(new Date());

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl">Devis {quote.quote_number}</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Émis le {frDate(quote.issue_date)} — valable jusqu&apos;au {frDate(quote.valid_until)}
          </p>
        </div>
        <StatusBadge kind="quote" status={status} />
      </div>

      <dl className="mt-8 grid gap-6 border-y py-6 text-sm sm:grid-cols-3">
        <div><dt className="text-muted-foreground">Client</dt><dd>{client.first_name} {client.last_name}</dd></div>
        <div><dt className="text-muted-foreground">Période</dt><dd>du {frDate(quote.start_date)} au {frDate(quote.end_date)}</dd></div>
        <div><dt className="text-muted-foreground">Événement</dt><dd>{client.event_type} — {client.event_address}</dd></div>
      </dl>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Détail du devis</caption>
          <thead>
            <tr className="border-b text-left">
              <th className="py-2 font-medium">Désignation</th>
              <th className="py-2 text-right font-medium">Qté</th>
              <th className="py-2 text-right font-medium">Jours</th>
              <th className="py-2 text-right font-medium">P.U. TTC / jour</th>
              <th className="py-2 text-right font-medium">Total TTC</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i} className="border-b">
                <td className="py-2">{item.label}</td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">
                  {item.days}
                  {item.billed_days != null && item.billed_days < item.days && (
                    <span className="text-muted-foreground block text-xs">{formatDays(item.billed_days)} facturés</span>
                  )}
                </td>
                <td className="py-2 text-right">{formatEuros(item.unit_price_cents)}</td>
                <td className="py-2 text-right">{formatEuros(item.line_total_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="mt-6 ml-auto max-w-xs space-y-2 text-sm">
        <div className="flex justify-between"><dt>Sous-total</dt><dd>{formatEuros(quote.subtotal_cents)}</dd></div>
        {quote.delivery_fee_cents > 0 && <div className="flex justify-between"><dt>Livraison</dt><dd>{formatEuros(quote.delivery_fee_cents)}</dd></div>}
        {quote.extra_fees_cents > 0 && <div className="flex justify-between"><dt>{quote.extra_fees_label || "Frais supplémentaires"}</dt><dd>{formatEuros(quote.extra_fees_cents)}</dd></div>}
        {quote.discount_cents > 0 && <div className="flex justify-between"><dt>Remise</dt><dd>− {formatEuros(quote.discount_cents)}</dd></div>}
        <div className="flex justify-between border-t pt-2 text-base font-medium"><dt>Total TTC</dt><dd>{formatEuros(quote.total_cents)}</dd></div>
      </dl>

      {quote.notes && <p className="text-muted-foreground mt-8 text-sm whitespace-pre-line">{quote.notes}</p>}
      {quote.conditions && (
        <section className="mt-8">
          <h2 className="mb-2 text-xl">Conditions de location</h2>
          <p className="text-muted-foreground text-sm whitespace-pre-line">{quote.conditions}</p>
        </section>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t pt-8">
        <Button asChild variant="outline">
          <a href={`/api/devis/${token}/pdf`} download>
            <Download /> Télécharger le PDF
          </a>
        </Button>
        {status === "sent" && !expired && <QuoteResponse token={token} />}
        {status === "sent" && expired && (
          <p className="text-destructive text-sm">Ce devis a expiré. Contactez-nous pour une nouvelle proposition.</p>
        )}
      </div>
    </div>
  );
}
