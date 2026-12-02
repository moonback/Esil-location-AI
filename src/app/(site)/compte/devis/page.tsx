import type { Metadata } from "next";
import Link from "next/link";
import { Download, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/product/status-badge";
import { requireUser } from "@/lib/auth";
import { frDate } from "@/lib/email/templates";
import { formatEuros } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mes devis", robots: { index: false } };

export default async function MyQuotesPage() {
  const { user } = await requireUser("/compte/devis");
  const supabase = await createClient();
  const { data: quotes } = await supabase
    .from("quotes")
    .select("id, quote_number, status, total_cents, issue_date, valid_until, public_token")
    .eq("user_id", user.id)
    .order("issue_date", { ascending: false });

  return (
    <section className="rounded-lg border bg-white p-5">
      <h1 className="mb-6 text-3xl">Mes devis</h1>
      {!quotes?.length ? (
        <p className="text-muted-foreground">Aucun devis pour le moment. Ils apparaissent ici dès leur envoi.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground border-b text-left">
                <th className="py-3 font-medium">N° devis</th>
                <th className="py-3 font-medium">Date</th>
                <th className="py-3 font-medium">Valable jusqu&apos;au</th>
                <th className="py-3 font-medium">Statut</th>
                <th className="py-3 text-right font-medium">Total TTC</th>
                <th className="py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id} className="border-b last:border-0">
                  <td className="py-3 font-medium">{q.quote_number}</td>
                  <td className="py-3 whitespace-nowrap">{frDate(q.issue_date)}</td>
                  <td className="py-3 whitespace-nowrap">{frDate(q.valid_until)}</td>
                  <td className="py-3"><StatusBadge kind="quote" status={q.status} /></td>
                  <td className="py-3 text-right font-semibold">{formatEuros(q.total_cents)}</td>
                  <td className="py-3">
                    <div className="flex justify-end gap-1">
                      <Button asChild size="sm" variant="ghost" aria-label={`Télécharger le devis ${q.quote_number} en PDF`}>
                        <a href={`/api/devis/${q.public_token}/pdf`} download><Download /></a>
                      </Button>
                      <Button asChild size="sm">
                        <Link href={`/devis/${q.public_token}`}><Eye /> {q.status === "sent" ? "Répondre" : "Voir"}</Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
