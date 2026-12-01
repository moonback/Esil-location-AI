"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Settings2 } from "lucide-react";
import { toast } from "sonner";
import { saveSeoModel } from "@/app/actions/admin-seo-settings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export type OpenRouterModelOption = { id: string; name: string };

export function OpenRouterModelSettings({
  selectedModel,
  models,
  apiKeyConfigured,
}: {
  selectedModel: string;
  models: OpenRouterModelOption[];
  apiKeyConfigured: boolean;
}) {
  const [model, setModel] = useState(selectedModel);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const availableModels = models.some((item) => item.id === selectedModel)
    ? models
    : [{ id: selectedModel, name: selectedModel + " (modèle actuellement enregistré)" }, ...models];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="lg">
          <Settings2 className="size-4" /> Fournisseur IA
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Fournisseur IA — OpenRouter</DialogTitle>
          <DialogDescription>
            Configurez le modèle utilisé pour générer les propositions SEO.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          action={(formData) => {
            formData.set("model_id", model);
            startTransition(async () => {
              const result = await saveSeoModel(formData);
              if (result.ok) {
                toast.success(result.message);
                setOpen(false);
                router.refresh();
              } else {
                toast.error(result.error);
              }
            });
          }}
        >
          <div className="grid gap-2">
            <label htmlFor="seo-openrouter-model" className="text-sm font-medium">Modèle OpenRouter</label>
            <select
              id="seo-openrouter-model"
              name="model_id"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              disabled={pending}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {availableModels.map((item) => (
                <option key={item.id} value={item.id}>{item.name} — {item.id}</option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              La liste provient du catalogue OpenRouter. Le choix est enregistré dans les paramètres SEO.
            </p>
            {models.length === 0 && (
              <p className="text-xs text-amber-700">
                Impossible de charger le catalogue OpenRouter pour le moment. Le modèle enregistré reste conservé ; réessayez plus tard.
              </p>
            )}
          </div>
          <div className="rounded-md border bg-muted/30 p-3">
            <p className="text-sm font-medium">Clé API</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {apiKeyConfigured ? "Clé API configurée côté serveur." : "Non configurée — ajoutez OPENROUTER_API_KEY dans les secrets de l’hébergement."}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>Annuler</Button>
            <Button type="submit" disabled={pending || !model}>{pending ? "Enregistrement…" : "Enregistrer le modèle"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
