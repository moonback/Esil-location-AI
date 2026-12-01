"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Clock3, Loader2, X } from "lucide-react";
import { approveEricAction, rejectEricAction } from "@/app/actions/eric";
import { Button } from "@/components/ui/button";
import type { Json } from "@/types/database";

type ActionRow = {
  id: string;
  action_type: string;
  summary: Json;
  status: string;
  created_at: string;
  expires_at: string;
  result: Json | null;
  error: string | null;
};

const statusLabel: Record<string,string> = {
  pending: "À confirmer", executing: "En cours", completed: "Exécutée",
  rejected: "Refusée", failed: "Échec", expired: "Expirée",
};
const euro = (value: unknown) => typeof value === "number" ? `${(value / 100).toFixed(2).replace(".", ",")} €` : null;
const display = (value: unknown) => typeof value === "string" ? value : "";

export function EricActionQueue({ initialItems }: { initialItems: ActionRow[] }) {
  const [items,setItems] = useState(initialItems);
  const [busy,setBusy] = useState<string | null>(null);

  async function handle(id: string, approve: boolean) {
    setBusy(id);
    try {
      if (approve) {
        const result = await approveEricAction(id);
        if (!result.ok) toast.error(result.error);
        else {
          toast.success(result.message ?? "Action exécutée.");
          setItems(current => current.map(item => item.id === id ? { ...item, status: "completed", result: result.data as Json } : item));
        }
      } else {
        const result = await rejectEricAction(id);
        if (!result.ok) toast.error(result.error);
        else {
          toast.success(result.message ?? "Proposition refusée.");
          setItems(current => current.map(item => item.id === id ? { ...item, status: "rejected" } : item));
        }
      }
    } catch {
      toast.error("Impossible de traiter cette proposition. Actualisez la page avant de réessayer.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {items.length === 0 ? <p className="text-muted-foreground text-sm">Aucune proposition d&apos;Eric pour le moment.</p> : items.map(item => {
        const summary = item.summary && typeof item.summary === "object" && !Array.isArray(item.summary) ? item.summary as Record<string, unknown> : {};
        const resultData = item.result && typeof item.result === "object" && !Array.isArray(item.result) ? item.result as Record<string, unknown> : null;
        const pending = item.status === "pending";
        return (
          <article key={item.id} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{display(summary.title) || "Action Eric"}</h3>
                <p className="text-muted-foreground text-xs">{display(summary.reference)} · {new Date(item.created_at).toLocaleString("fr-FR")}</p>
              </div>
              <span className={pending ? "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900" : "rounded-full bg-muted px-2.5 py-1 text-xs font-medium"}>{statusLabel[item.status] ?? item.status}</span>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {summary.client ? <div><dt className="text-muted-foreground text-xs">Client</dt><dd>{display(summary.client)}</dd></div> : null}
              {summary.email ? <div><dt className="text-muted-foreground text-xs">E-mail</dt><dd>{display(summary.email)}</dd></div> : null}
              {summary.start_date ? <div><dt className="text-muted-foreground text-xs">Période</dt><dd>Du {display(summary.start_date)} au {display(summary.end_date)}</dd></div> : null}
              {summary.estimated_total_cents !== undefined || summary.total_cents !== undefined ? <div><dt className="text-muted-foreground text-xs">Montant estimé / devis</dt><dd>{euro(summary.estimated_total_cents ?? summary.total_cents) ?? "—"}</dd></div> : null}
              {summary.item_count !== undefined ? <div><dt className="text-muted-foreground text-xs">Lignes de matériel</dt><dd>{String(summary.item_count)}</dd></div> : null}
            </dl>
            {pending ? (
              <>
                <p className="text-muted-foreground mt-3 flex items-center gap-1.5 text-xs"><Clock3 className="size-3.5"/> Expire le {new Date(item.expires_at).toLocaleString("fr-FR")}. La disponibilité du stock est revérifiée au moment de confirmer une location.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void handle(item.id,true)} disabled={busy !== null}>{busy === item.id ? <Loader2 className="animate-spin"/> : <Check/>} Confirmer et exécuter</Button>
                  <Button size="sm" variant="outline" onClick={() => void handle(item.id,false)} disabled={busy !== null}><X/> Refuser</Button>
                </div>
              </>
            ) : null}
            {item.status === "completed" && item.result ? <p className="text-sm mt-3 text-emerald-700">Résultat : {display(resultData?.quoteNumber) || display(resultData?.rentalNumber) || "Action terminée"}</p> : null}
            {item.error ? <p className="mt-3 text-sm text-destructive">{item.error}</p> : null}
          </article>
        );
      })}
    </div>
  );
}
