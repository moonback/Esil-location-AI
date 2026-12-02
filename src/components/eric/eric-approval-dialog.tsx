"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Loader2, ShieldCheck, X } from "lucide-react";
import { approveEricAction, getEricProposal, rejectEricAction, type EricProposal } from "@/app/actions/eric";
import { ERIC_ACTION_LABEL, EricProposalDetails } from "@/components/admin/eric-proposal-details";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * Human authorisation of a write Eric prepared during the call. The click here is the approval:
 * the server claims the proposal and runs it, exactly as from the admin queue.
 */
export function EricApprovalDialog({ proposalId, name, onClose, onDecision }: {
  proposalId: string;
  name: string;
  onClose: () => void;
  onDecision: (text: string) => void;
}) {
  const [proposal, setProposal] = useState<EricProposal | null | undefined>(undefined);
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    getEricProposal(proposalId).then((data) => { if (live) setProposal(data); }).catch(() => { if (live) setProposal(null); });
    return () => { live = false; };
  }, [proposalId]);

  const title = proposal ? ERIC_ACTION_LABEL[proposal.action_type] ?? "Action d'Eric" : "Autorisation requise";
  const reference = proposal && proposal.summary && typeof proposal.summary === "object" && !Array.isArray(proposal.summary) ? String((proposal.summary as Record<string, unknown>).reference ?? "") : "";
  const actionable = proposal?.status === "pending";

  const decide = (approve: boolean) => start(async () => {
    if (approve) {
      const result = await approveEricAction(proposalId);
      if (!result.ok) {
        toast.error(result.error);
        onDecision(`l'administrateur a autorisé « ${title} » (${reference}) mais l'exécution a échoué : ${result.error}`);
      } else {
        toast.success(result.message ?? "Action exécutée.");
        const data = result.data as Record<string, unknown>;
        const created = data.productName ?? data.quoteNumber ?? data.rentalNumber ?? reference;
        onDecision(`l'administrateur a autorisé « ${title} » et le serveur a confirmé l'exécution (${String(created)}).`);
      }
    } else {
      const result = await rejectEricAction(proposalId);
      if (!result.ok) toast.error(result.error);
      onDecision(`l'administrateur a refusé « ${title} » (${reference}). Rien n'a été modifié.`);
    }
    onClose();
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent className="gap-0 p-0 sm:max-w-lg" showCloseButton={!pending}>
        <DialogHeader className="border-b border-[#efebe3] px-5 pt-5 pb-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 ring-1 ring-amber-200"><ShieldCheck className="size-5 text-amber-800" aria-hidden /></span>
            <div className="min-w-0 pr-6">
              <DialogTitle className="text-base">{title}</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs leading-5">
                {name} a préparé cette opération. Rien n&apos;est fait sans votre autorisation.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="max-h-[55dvh] overflow-y-auto px-5 py-4">
          {proposal === undefined ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" aria-hidden /> Chargement du détail…</p>
          ) : proposal === null ? (
            <p className="text-destructive text-sm">Proposition introuvable.</p>
          ) : (
            <>
              <EricProposalDetails actionType={proposal.action_type} summary={proposal.summary} payload={proposal.payload} />
              {actionable ? (
                <p className="text-muted-foreground mt-4 text-xs">Expire à {new Date(proposal.expires_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}. Elle reste aussi disponible dans Assistant vocal › Activité.</p>
              ) : (
                <p className="mt-4 text-sm text-amber-800">Cette proposition n&apos;est plus en attente ({proposal.status}).</p>
              )}
            </>
          )}
        </div>

        <DialogFooter className="m-0 flex-row justify-end gap-2 rounded-b-xl border-t border-[#efebe3] bg-[#faf8f3] px-5 py-3">
          {actionable ? (
            <>
              <Button type="button" variant="outline" className="active:scale-[0.97]" disabled={pending} onClick={() => decide(false)}><X /> Refuser</Button>
              <Button type="button" className="active:scale-[0.97]" disabled={pending} onClick={() => decide(true)} autoFocus>
                {pending ? <Loader2 className="animate-spin" /> : <Check />} Autoriser et exécuter
              </Button>
            </>
          ) : (
            <Button type="button" variant="outline" onClick={onClose}>Fermer</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
