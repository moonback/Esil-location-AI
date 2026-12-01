"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Database, RefreshCw, Save } from "lucide-react";
import { processProductEmbeddingBatch, queueAllProductEmbeddings, saveProductEmbeddingModel } from "@/app/actions/product-embeddings";
import { Button } from "@/components/ui/button";

type EmbeddingModel = {
  id: string;
  name: string;
  context_length: number | null;
  prompt_price: number | null;
};

type EmbeddingStats = {
  products: number;
  indexed: number;
  pending: number;
  model: string;
  available: boolean;
};

export function EricProductVectorIndexer({
  stats,
  models,
  modelsError,
}: {
  stats: EmbeddingStats;
  models: EmbeddingModel[];
  modelsError?: string;
}) {
  const [progress, setProgress] = useState(stats);
  const [selectedModel, setSelectedModel] = useState(stats.model);
  const [running, startTransition] = useTransition();
  const [savingModel, startModelTransition] = useTransition();
  const currentModelExists = models.some((model) => model.id === progress.model);

  function saveModel() {
    startModelTransition(async () => {
      const result = await saveProductEmbeddingModel(selectedModel);
      if (!result.ok) {
        toast.error(result.error ?? "Impossible d'enregistrer ce modèle.");
        return;
      }
      const remaining = result.pending ?? 0;
      setProgress((current) => ({ ...current, model: selectedModel, indexed: 0, pending: remaining }));
      toast.success("Modèle enregistré. Le catalogue doit être entièrement revectorisé.");
    });
  }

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
        setProgress((current) => ({ ...current, indexed: 0, pending: remaining }));
      }
      let totalProcessed = 0;
      let totalFailed = 0;
      let safety = 0;
      while (remaining > 0 && safety < 500) {
        safety++;
        const result = await processProductEmbeddingBatch();
        if (!result.ok || !result.data) {
          toast.error(result.error ?? "Échec de l'indexation.");
          break;
        }
        totalProcessed += result.data.processed;
        totalFailed += result.data.failed;
        remaining = result.data.remaining;
        setProgress((current) => ({ ...current, indexed: Math.min(current.products, current.indexed + result.data!.processed), pending: remaining }));
        if (result.data.failed > 0) {
          toast.error(result.data.errors[0] ?? "L'indexation est bloquée sur des erreurs.");
          break;
        }
      }
      if (remaining === 0) {
        setProgress((current) => ({ ...current, indexed: current.products, pending: 0 }));
        toast.success(`Indexation terminée : ${totalProcessed} produit(s) traité(s), ${totalFailed} erreur(s).`);
      } else if (safety >= 500) {
        toast.error("Limite de sécurité atteinte. Relancez l'indexation pour continuer.");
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
      {!progress.available ? <p className="text-sm text-destructive">La base vectorielle n&apos;est pas disponible. Appliquez les migrations 20261201000023 et 20261201000024.</p> : (
        <>
          <div className="space-y-2 rounded-lg border p-3">
            <label htmlFor="eric-embedding-model" className="block text-sm font-medium">Modèle d&apos;embeddings OpenRouter</label>
            <select
              id="eric-embedding-model"
              className="border-input h-10 w-full rounded-md border bg-white px-3 text-sm"
              value={selectedModel}
              onChange={(event) => setSelectedModel(event.target.value)}
              disabled={running || savingModel}
            >
              {!currentModelExists && <option value={progress.model}>{progress.model} (modèle actuellement configuré)</option>}
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} — {model.id}{model.prompt_price !== null ? ` · $${(model.prompt_price * 1_000_000).toFixed(4)}/M tokens` : ""}
                </option>
              ))}
            </select>
            {modelsError ? (
              <p className="text-sm text-destructive">{modelsError}</p>
            ) : (
              <p className="text-muted-foreground text-xs">La liste vient de l&apos;API OpenRouter. Le modèle est testé avant activation : seuls ceux qui renvoient exactement 768 dimensions sont acceptés.</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" onClick={saveModel} disabled={running || savingModel || selectedModel === progress.model || models.length === 0}>
                {savingModel ? <RefreshCw className="animate-spin" /> : <Save />}
                {savingModel ? "Validation du modèle…" : "Enregistrer le modèle"}
              </Button>
              <span className="text-muted-foreground text-xs">Modèle actif : <code>{progress.model}</code></span>
            </div>
            <p className="text-muted-foreground text-xs">Changer de modèle efface les anciens vecteurs et remet tous les produits en file d&apos;indexation pour éviter de mélanger plusieurs espaces vectoriels.</p>
          </div>
          <p className="text-muted-foreground text-sm">Les nouveaux produits et les modifications de nom, description, caractéristiques, catégorie ou visibilité sont ajoutés automatiquement à la file. Le traitement utilise le modèle OpenRouter sélectionné et s&apos;effectue par lots de 8 produits.</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => startIndexing(false)} disabled={running || savingModel || progress.pending === 0}>
              {running ? <RefreshCw className="animate-spin" /> : <Database />}
              {running ? "Vectorisation en cours…" : progress.pending === 0 ? "Catalogue à jour" : "Traiter les produits en attente"}
            </Button>
            <Button type="button" variant="outline" onClick={() => startIndexing(true)} disabled={running || savingModel || progress.products === 0}>
              Réindexer tout le catalogue
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
