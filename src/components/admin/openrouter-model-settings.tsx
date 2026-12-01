"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveSeoModel } from "@/app/actions/admin-seo-settings";
import { Button } from "@/components/ui/button";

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
  const router = useRouter();
  const availableModels = models.some((item) => item.id === selectedModel)
    ? models
    : [{ id: selectedModel, name: selectedModel + " (modèle actuellement enregistré)" }, ...models];

  return (
    <form
      className="space-y-4"
      action={(formData) => {
        formData.set("model_id", model);
        startTransition(async () => {
          const result = await saveSeoModel(formData);
          if (result.ok) {
            toast.success(result.message);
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
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Clé API : {apiKeyConfigured ? "configurée côté serveur" : "non configurée — ajoutez OPENROUTER_API_KEY dans les secrets de l’hébergement"}.
        </p>
        <Button type="submit" disabled={pending || !model}>{pending ? "Enregistrement…" : "Enregistrer le modèle"}</Button>
      </div>
    </form>
  );
}
