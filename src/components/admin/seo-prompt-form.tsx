"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { saveSeoPrompt } from "@/app/actions/admin-seo-settings";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function SeoPromptForm({ saved, defaultPrompt, guardrails, maxLength }: { saved: string | null; defaultPrompt: string; guardrails: string; maxLength: number }) {
  const initial = saved ?? defaultPrompt;
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = value !== initial;
  const isDefault = value.trim() === defaultPrompt;

  const submit = (prompt: string) => {
    const formData = new FormData();
    formData.set("prompt", prompt);
    start(async () => {
      const result = await saveSeoPrompt(formData);
      if (!result.ok) return void toast.error(result.error);
      toast.success(result.message);
      setValue(prompt.trim() || defaultPrompt);
      router.refresh();
    });
  };

  return (
    <>
      <Panel
        title="Prompt de l’IA SEO"
        description="Consignes éditoriales envoyées au modèle pour rédiger les titres, meta descriptions et mots-clés. Les modifications s’appliquent au prochain audit."
        actions={<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", saved ? "bg-brass/10 text-brass-deep" : "bg-muted text-muted-foreground")}>{saved ? "Personnalisé" : "Par défaut"}</span>}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(value);
          }}
          className="space-y-3"
        >
          <label htmlFor="seo-prompt" className="sr-only">Prompt SEO</label>
          <Textarea
            id="seo-prompt"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={maxLength}
            rows={16}
            spellCheck
            className="min-h-80 font-mono text-[13px] leading-6"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={cn("text-xs tabular-nums", value.length > maxLength * 0.9 ? "text-amber-800" : "text-muted-foreground")}>
              {value.length.toLocaleString("fr-FR")} / {maxLength.toLocaleString("fr-FR")} caractères
              {dirty ? <span className="ml-2 font-medium text-brass-deep">· modifications non enregistrées</span> : null}
            </p>
            <div className="flex flex-wrap gap-2">
              {dirty ? <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setValue(initial)}>Annuler</Button> : null}
              <Button type="button" variant="outline" size="sm" disabled={pending || (isDefault && !saved)} onClick={() => submit("")}>
                <RotateCcw /> Rétablir le prompt par défaut
              </Button>
              <Button type="submit" size="sm" disabled={pending || !dirty || !value.trim()}>
                <Save /> {pending ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </div>
        </form>
      </Panel>

      <Panel title="Règles imposées" description="Ajoutées automatiquement après votre prompt et prioritaires : elles protègent contre les inventions et garantissent un format exploitable. Elles ne sont pas modifiables.">
        <div className="flex gap-3 rounded-xl border border-dashed border-[#e2dccf] bg-[#faf8f3] p-4">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <ul className="space-y-1.5 text-xs leading-5 text-muted-foreground">
            {guardrails.split("\n").map((rule) => <li key={rule}>{rule}</li>)}
          </ul>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Le modèle reçoit aussi, pour chaque fiche, les faits du catalogue (nom, catégorie, descriptions, caractéristiques, ville) et les problèmes relevés par l’audit.</p>
      </Panel>
    </>
  );
}
