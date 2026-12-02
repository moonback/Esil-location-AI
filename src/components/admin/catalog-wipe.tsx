"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteCatalog } from "@/app/actions/admin-catalog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const WORD = "SUPPRIMER";

/** Deletes the whole catalogue (products, photos, categories) after the admin types the confirmation word. */
export function CatalogWipe() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) { setOpen(next); setTyped(""); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-destructive"><Trash2 /> Tout supprimer</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Supprimer tout le catalogue ?</DialogTitle>
          <DialogDescription>
            Tous les produits, leurs photos et toutes les catégories seront définitivement supprimés de la base. Action irréversible. Les produits déjà loués sont conservés (désactivés) pour garder l&apos;historique des locations.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            start(async () => {
              const result = await deleteCatalog(typed);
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
