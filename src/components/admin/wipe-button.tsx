"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deleteCatalog } from "@/app/actions/admin-catalog";
import { purgeSales } from "@/app/actions/admin-ops";
import type { ActionResult } from "@/lib/errors";

const WORD = "SUPPRIMER";

export function CatalogWipe() {
  return (
    <WipeButton
      action={deleteCatalog}
      label="Tout supprimer"
      title="Supprimer tout le catalogue ?"
      description="Tous les produits, leurs photos et toutes les catégories seront définitivement supprimés de la base. Action irréversible. Les produits déjà loués sont conservés (désactivés) pour garder l'historique des locations."
    />
  );
}

export function SalesWipe() {
  return (
    <WipeButton
      action={purgeSales}
      label="Tout vider"
      title="Vider demandes, devis et locations ?"
      description="Toutes les demandes de devis, tous les devis (envoyés et acceptés compris) et toutes les locations seront définitivement supprimés de la base, avec leurs lignes et notes. Action irréversible. Les produits, catégories et clients ne sont pas touchés."
    />
  );
}

/** Bulk deletion button: runs the action only after the admin types the confirmation word (re-checked on the server). */
export function WipeButton({ action, label, title, description }: { action: (confirmation: string) => Promise<ActionResult<unknown>>; label: string; title: string; description: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) { setOpen(next); setTyped(""); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-destructive"><Trash2 /> {label}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            start(async () => {
              const result = await action(typed);
              if (!result.ok) {
                toast.error(result.error);
                return;
              }
              toast.success(result.message);
              setOpen(false);
              setTyped("");
              router.refresh();
            });
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor="wipe-confirm" className="text-sm font-medium">Tapez <strong>{WORD}</strong> pour confirmer</label>
            <Input id="wipe-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" disabled={pending} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" variant="destructive" disabled={pending || typed !== WORD}>{pending ? "Suppression…" : "Supprimer définitivement"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
