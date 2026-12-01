"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { removeLogo, saveAppearanceTheme, uploadLogo } from "@/app/actions/admin-ops";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_THEME, FONT_PAIRS, contrastChecks, themeSchema, type Theme } from "@/lib/theme";

const COLOURS = [
  { key: "ink", label: "Fond sombre / texte" },
  { key: "brass", label: "Accent principal" },
  { key: "brass_deep", label: "Accent foncé" },
  { key: "background", label: "Fond clair" },
] as const;

export function AppearanceForm({ defaults, logoUrl }: { defaults: Theme; logoUrl: string | null }) {
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(defaults);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const checks = contrastChecks(theme);
  const validation = themeSchema.safeParse(theme);
  const set = <K extends keyof Theme>(key: K, value: Theme[K]) => setTheme((current) => ({ ...current, [key]: value }));

  const save = () => start(async () => {
    const result = await saveAppearanceTheme(theme);
    if (!result.ok) toast.error(result.error);
    else { toast.success(result.message); router.refresh(); }
  });

  const handleLogo = (file?: File) => {
    if (!file) return;
    const data = new FormData();
    data.append("file", file);
    start(async () => {
      const result = await uploadLogo(data);
      if (result.ok) { toast.success(result.message); router.refresh(); }
      else toast.error(result.error);
    });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.03)] sm:p-6">
        <h2 className="font-semibold">Logo du site</h2>
        <p className="text-muted-foreground mt-1 text-sm">Logo utilisé dans l’en-tête du site et sur les documents.</p>
        <div className="mt-4 flex flex-wrap items-center gap-5">
          <div className="bg-muted relative grid h-24 w-48 place-items-center overflow-hidden rounded-xl border border-border/70">
            {logoUrl ? <Image src={logoUrl} alt="Logo actuel" fill sizes="192px" className="object-contain p-2" /> : <span className="text-muted-foreground text-xs">Logo par défaut</span>}
          </div>
          <input ref={fileInput} type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(event) => { handleLogo(event.target.files?.[0]); event.target.value = ""; }} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => fileInput.current?.click()}>Choisir un logo</Button>
            {logoUrl && <Button type="button" variant="ghost" disabled={pending} onClick={() => start(async () => { const result = await removeLogo(); if (result.ok) { toast.success(result.message); router.refresh(); } else toast.error(result.error); })}>Retirer</Button>}
          </div>
          <p className="text-muted-foreground w-full text-xs">PNG ou JPEG, 2 Mo maximum.</p>
        </div>
      </section>

      <section className="rounded-lg border bg-white p-5">
        <h2 className="font-semibold">Palette de couleurs</h2>
        <p className="text-muted-foreground mt-1 text-sm">Les couleurs sont appliquées au site public après enregistrement.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {COLOURS.map(({ key, label }) => (
            <Field key={key} label={label}>
              <div className="flex items-center gap-3">
                <input aria-label={label} type="color" value={theme[key]} onChange={(event) => set(key, event.target.value)} className="h-10 w-14 cursor-pointer rounded border bg-white p-1" />
                <Input value={theme[key]} onChange={(event) => set(key, event.target.value)} spellCheck={false} />
              </div>
            </Field>
          ))}
        </div>
        <div className="mt-4 space-y-2" aria-live="polite">
          {checks.map((check) => (
            <p key={check.label} className={check.ratio >= check.min ? "text-xs text-green-700" : "text-xs text-destructive"}>
              {check.ratio >= check.min ? "✓" : "!"} {check.label} : {check.ratio.toFixed(2)}:1 (minimum {check.min}:1)
            </p>
          ))}
        </div>
      </section>

      <section className="rounded-lg border bg-white p-5">
        <h2 className="font-semibold">Typographies et formes</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Association typographique">
            <select value={theme.fonts} onChange={(event) => set("fonts", event.target.value as Theme["fonts"])} className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm">
              {Object.entries(FONT_PAIRS).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
            </select>
          </Field>
          <Field label="Arrondi des éléments" hint="De 0 (angles droits) à 1,2 rem.">
            <Input type="number" min="0" max="1.2" step="0.05" value={theme.radius} onChange={(event) => set("radius", Number(event.target.value))} />
          </Field>
        </div>
        <div className="mt-5 rounded-xl border border-border/70 p-5 shadow-inner" style={{ backgroundColor: theme.background, borderRadius: `${theme.radius}rem`, color: theme.ink }}>
          <p className="text-xs uppercase tracking-widest" style={{ color: theme.brass_deep }}>Aperçu du thème</p>
          <h3 className="mt-2 text-2xl" style={{ fontFamily: "var(--font-display)" }}>ESIL-LOCATION</h3>
          <p className="mt-1 text-sm" style={{ fontFamily: "var(--font-body)" }}>Un aperçu des couleurs, du contraste et des arrondis.</p>
          <button type="button" className="mt-4 px-4 py-2 text-sm font-medium" style={{ backgroundColor: theme.brass, color: theme.ink, borderRadius: `${theme.radius}rem` }}>Bouton principal</button>
        </div>
      </section>

      {!validation.success && <p role="alert" className="text-destructive text-sm">{validation.error.issues[0]?.message ?? "Vérifiez les valeurs du thème."}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" disabled={pending} onClick={() => setTheme({ ...DEFAULT_THEME })}>Réinitialiser</Button>
        <Button type="button" size="lg" disabled={pending || !validation.success} onClick={save}>{pending ? "Enregistrement…" : "Enregistrer l’apparence"}</Button>
      </div>
    </div>
  );
}
