"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteAllEricSessions } from "@/app/actions/eric";

export function ClearEricSessionsButton() {
  const [busy, setBusy] = useState(false);

  async function clearAll() {
    if (!window.confirm("Supprimer définitivement toutes les sessions et leurs conversations ? Les actions à valider seront conservées.")) return;
    setBusy(true);
    try {
      const result = await deleteAllEricSessions();
      if (!result.ok) toast.error(result.error);
      else {
        toast.success(result.message ?? "Sessions supprimées.");
        window.location.reload();
      }
    } catch {
      toast.error("Impossible de supprimer les sessions. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void clearAll()} disabled={busy}>
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
      Effacer tout
    </Button>
  );
}
