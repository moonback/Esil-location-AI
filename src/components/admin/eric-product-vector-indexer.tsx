"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Database, RefreshCw } from "lucide-react";
import { processProductEmbeddingBatch, queueAllProductEmbeddings } from "@/app/actions/product-embeddings";
import { Button } from "@/components/ui/button";

export function EricProductVectorIndexer({ stats }: { stats: { products: number; indexed: number; pending: number; available: boolean } }) {
  const [progress, setProgress] = useState(stats);
  const [running, startTransition] = useTransition();

  function startIndexing(rebuild = false) {
    startTransition(async () => {
      let remaining = progress.pending;
      if (rebuild) {
        const queued = await queueAllProductEmbeddings();
        if (!queued.ok) {
          toast.error(queued.error ?? "Impossible de préparer la reconstruction.");
          return;
        }
        remaining = queued.pending ?? 0;
        setProgress(current => ({ ...current, indexed: 0, pending: remaining }));
      }
      let totalProcessed = 0;
      let totalFailed = 0;
      let safety = 0;
      while (remaining > 0 && safety < 500) {
        safety++;
        const result = await processProductEmbeddingBatch();
        if (!result.ok || !result.data) {
          toast.error(result.error ?? "Échec de l&apos;indexation.");
          break;
        }
        totalProcessed += result.data.processed;
        totalFailed += result.data.failed;
        remaining = result.data.remaining;
        setProgress(current => ({ ...current, indexed: Math.min(current.products, current.indexed + result.data!.processed), pending: remaining }));
        if (result.data.failed > 0) {
          toast.error(result.data.errors[0] ?? "L&apos;indexation est bloquée sur des erreurs.");
          break;
        }
      }
      if (remaining === 0) {
        setProgress(current => ({ ...current, indexed: current.products, pending: 0 }));
        toast.success(`Indexation terminée : ${totalProcessed} produit(s) traité(s), ${totalFailed} erreur(s).`);
      } else if (safety >= 500) {
        toast.error("Limite de sécurité atteinte. Relancez l&apos;indexation pour continuer.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-muted/50 p-3"><p className="text-muted-foreground text-xs">Produits catalogue</p><p className="text-2xl font-semibold tabular-nums">{progress.products}</p></div>
        <div className="rounded-lg bg-muted/50 p-3"><p className="text-muted-foreground text-xs">Vecteurs générés</p><p className="text-2xl font-semibold tabular-nums">{progress.indexed}</p></div>
        <div className="rounded-lg bg-muted/50 p-3"><p className="text-muted-foreground text-xs">À indexer</p><p className="text-2xl font-semibold tabular-nums">{progress.pending}</p></div>
      </div>
      {!progress.available ? <p className="text-sm text-destructive">La base vectorielle n&apos;est pas disponible. Appliquez la migration 20261201000023_product_vector_search.sql.</p> : (
        <>
          <p className="text-muted-foreground text-sm">Les nouveaux produits et les modifications de nom, description, caractéristiques, catégorie ou visibilité sont ajoutés automatiquement à la file. Le traitement utilise Gemini Embedding et s&apos;effectue par lots de 8 produits.</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => startIndexing(false)} disabled={running || progress.pending === 0}>
              {running ? <RefreshCw className="animate-spin" /> : <Database />}
              {running ? "Vectorisation en cours…" : progress.pending === 0 ? "Catalogue à jour" : "Traiter les produits en attente"}
            </Button>
            <Button type="button" variant="outline" onClick={() => startIndexing(true)} disabled={running || progress.products === 0}>
              Réindexer tout le catalogue
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
