"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ERIC_CHAT_FALLBACK_MODEL, ERIC_DEFAULT_CHAT_MODEL } from "@/lib/eric/config";

type Provider = "google" | "openrouter";
type Model = { id: string; name: string };

const PROVIDERS: { value: Provider; label: string }[] = [
  { value: "google", label: "Google Gemini" },
  { value: "openrouter", label: "OpenRouter" },
];

/** Written-chat model: pick the provider first, then one of its models. An OpenRouter id is "vendor/model", which is how the server routes it. */
export function EricChatModelPicker({ value, onChange, models, configured }: {
  value: string;
  onChange: (model: string) => void;
  models: Record<Provider, Model[]>;
  configured: Record<Provider, boolean>;
}) {
  const id = useId();
  const [provider, setProvider] = useState<Provider>(value.includes("/") ? "openrouter" : "google");
  // Switching back and forth keeps each provider's last choice.
  const lastRef = useRef<Record<Provider, string>>({ google: value.includes("/") ? "" : value, openrouter: value.includes("/") ? value : "" });
  const list = models[provider];
  const known = list.some((model) => model.id === value);

  const choose = (next: Provider) => {
    if (next === provider) return;
    setProvider(next);
    onChange(lastRef.current[next] || models[next][0]?.id || (next === "google" ? ERIC_DEFAULT_CHAT_MODEL : ""));
  };
  const pick = (model: string) => {
    lastRef.current[provider] = model;
    onChange(model);
  };

  return (
    <div className="space-y-3 sm:col-span-2">
      <div>
        <p id={`${id}-label`} className="text-sm font-medium">Modèle du chat écrit</p>
        <p className="text-muted-foreground text-xs">Choisissez le fournisseur, puis le modèle. Il doit savoir appeler des outils : pour OpenRouter, seuls les modèles compatibles sont listés.</p>
      </div>
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="bg-muted inline-flex gap-1 rounded-lg p-1">
        {PROVIDERS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={provider === option.value}
            onClick={() => choose(option.value)}
            className={cn("focus-visible:ring-brass rounded-md px-3 py-1.5 text-sm font-medium transition-[background-color,color] duration-150 focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none", provider === option.value ? "text-foreground bg-white shadow-sm" : "text-muted-foreground [@media(hover:hover)]:hover:text-foreground")}
          >
            {option.label} <span className="text-muted-foreground font-normal tabular-nums">· {models[option.value].length}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-model`} className="text-sm font-medium">{provider === "google" ? "Modèle Gemini" : "Modèle OpenRouter"}</label>
        <select
          id={`${id}-model`}
          value={value}
          onChange={(event) => pick(event.target.value)}
          className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm"
        >
          {!value ? <option value="" disabled>Choisir un modèle…</option> : null}
          {value && !known ? <option value={value}>{value} (enregistré)</option> : null}
          {list.map((model) => <option key={model.id} value={model.id}>{model.name === model.id ? model.id : `${model.name} — ${model.id}`}</option>)}
        </select>
        <p className="text-muted-foreground text-xs">
          {provider === "google"
            ? `Modèles Gemini accessibles avec GEMINI_API_KEY. S'il est saturé, ${ERIC_CHAT_FALLBACK_MODEL} prend le relais.`
            : "Catalogue OpenRouter filtré sur les modèles compatibles outils, facturé sur votre compte OpenRouter."}
        </p>
        {!configured[provider] ? (
          <p className="text-sm text-amber-800" role="alert">{provider === "google" ? "GEMINI_API_KEY" : "OPENROUTER_API_KEY"} n&apos;est pas configurée sur le serveur : le chat écrit ne pourra pas répondre avec ce fournisseur.</p>
        ) : null}
        {!list.length ? <p className="text-sm text-amber-800">Impossible de charger la liste des modèles pour le moment ; réessayez plus tard.</p> : null}
      </div>
    </div>
  );
}
