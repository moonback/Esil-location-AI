"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ERIC_VOICES } from "@/lib/eric/config";
import { cn } from "@/lib/utils";

const FILTERS = [{ value: "toutes", label: "Toutes" }, { value: "grave", label: "Graves" }, { value: "aiguë", label: "Aiguës" }] as const;

/** Gallery of the prebuilt Gemini voices. */
export function EricVoicePicker({ name = "Eric", value, onChange }: { name?: string; value: string; onChange: (voice: string) => void }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("toutes");
  const voices = ERIC_VOICES.filter((voice) => filter === "toutes" || voice.timbre === filter);
  const known = ERIC_VOICES.some((voice) => voice.name === value);

  return (
    <fieldset className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <legend className="text-sm font-medium">Voix de {name}</legend>
          <p className="text-muted-foreground mt-1 text-xs">
            {ERIC_VOICES.length} voix Gemini, toutes capables de parler français.
            {known ? null : <> Voix actuelle : <strong>{value}</strong> (hors liste).</>}
          </p>
        </div>
        <div className="flex gap-1 rounded-full border p-0.5" role="group" aria-label="Filtrer les voix">
          {FILTERS.map((item) => (
            <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}
              className={cn("rounded-full px-3 py-1 text-xs font-medium transition-colors", filter === item.value ? "bg-ink text-paper" : "text-muted-foreground hover:text-foreground")}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {voices.map((voice) => {
          const selected = voice.name === value;
          return (
            <label key={voice.name} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brass", selected ? "border-brass bg-brass/10" : "hover:bg-muted/40")}>
              <input type="radio" name="eric-voice" value={voice.name} checked={selected} onChange={() => onChange(voice.name)} className="sr-only" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{voice.name}</span>
                <span className="text-muted-foreground block text-xs">{voice.style} · {voice.timbre}</span>
              </span>
              {selected ? <Check className="text-brass size-4 shrink-0" aria-label="Voix choisie" /> : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
