"use client";

import { useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { Check, ChevronRight, Clock3, Loader2, X } from "lucide-react";
import { EricProposalDetails } from "@/components/admin/eric-proposal-details";
import { approveEricAction, rejectEricAction } from "@/app/actions/eric";
import { Button } from "@/components/ui/button";
import type { Json } from "@/types/database";

type ActionRow = {
  id: string;
  action_type: string;
  summary: Json;
  payload: Json;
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

  const pendingItems = items.filter(item => item.status === "pending" || item.status === "executing");
  const processedItems = items.filter(item => item.status !== "pending" && item.status !== "executing");

  function renderItem(item: ActionRow) {
    const summary = item.summary && typeof item.summary === "object" && !Array.isArray(item.summary) ? item.summary as Record<string, unknown> : {};
    const resultData = item.result && typeof item.result === "object" && !Array.isArray(item.result) ? item.result as Record<string, unknown> : null;
    const pending = item.status === "pending";
    return (
      <article key={item.id} className={pending ? "rounded-xl border border-amber-200 bg-amber-50/40 p-4" : "rounded-xl border border-[#eee9df] bg-[#faf9f6] p-3"}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className={pending ? "font-semibold text-[#25221d]" : "text-sm font-medium text-muted-foreground"}>{display(summary.title) || "Action Eric"}</h3>
            <p className="text-muted-foreground text-xs">{display(summary.reference)} · {new Date(item.created_at).toLocaleString("fr-FR")}</p>
          </div>
          <span className={pending ? "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900" : "rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"}>{statusLabel[item.status] ?? item.status}</span>
        </div>
        <details open={pending} className="group mt-3 rounded-lg border border-[#efebe3] bg-[#fffefa]">
          <summary className="text-muted-foreground flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-medium select-none hover:text-[#201e19] [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-3.5 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
            Détail de l&apos;opération
          </summary>
          <div className="border-t border-[#efebe3] px-3 py-2">
            <EricProposalDetails actionType={item.action_type} summary={item.summary} payload={item.payload} />
          </div>
        </details>
        {pending ? (
          <>
            <p className="text-muted-foreground mt-3 flex items-center gap-1.5 text-xs"><Clock3 className="size-3.5"/> Expire le {new Date(item.expires_at).toLocaleString("fr-FR")}. La disponibilité du stock est revérifiée au moment de confirmer une location.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void handle(item.id,true)} disabled={busy !== null}>{busy === item.id ? <Loader2 className="animate-spin"/> : <Check/>} Confirmer et exécuter</Button>
              <Button size="sm" variant="outline" onClick={() => void handle(item.id,false)} disabled={busy !== null}><X/> Refuser</Button>
            </div>
          </>
        ) : null}
        {item.status === "completed" && item.result ? (
          <p className="text-xs mt-2 text-muted-foreground">
            Résultat : {display(resultData?.quoteNumber) || display(resultData?.rentalNumber) || display(resultData?.productName) || "Action terminée"}
            {typeof resultData?.productId === "string" ? <> · <Link href={"/admin/produits/" + resultData.productId} className="font-medium underline underline-offset-2">Ouvrir la fiche</Link></> : null}
          </p>
        ) : null}
        {item.error ? <p className="mt-2 text-xs text-destructive">{item.error}</p> : null}
      </article>
    );
  }

  return (
    <div className="space-y-4">
      {pendingItems.length === 0 ? <p className="rounded-xl border border-dashed border-[#e9e4da] px-4 py-8 text-center text-sm text-muted-foreground">Aucune action en attente de validation.</p> : <div className="space-y-3">{pendingItems.map(renderItem)}</div>}
      {processedItems.length > 0 ? (
        <details className="group rounded-xl border border-[#eee9df] bg-[#faf9f6]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-muted-foreground hover:text-[#201e19] [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2"><ChevronRight className="size-4 transition-transform group-open:rotate-90" />Historique des actions terminées</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{processedItems.length}</span>
          </summary>
          <div className="space-y-2 border-t border-[#eee9df] p-3">{processedItems.map(renderItem)}</div>
        </details>
      ) : null}
    </div>
  );
}
