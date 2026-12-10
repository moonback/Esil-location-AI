"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveSeasonTheme } from "@/app/actions/admin-ops";
import { Panel } from "@/components/admin/ui";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SEASONS, type Festive, type Season } from "@/lib/theme";

/** Admin › Thèmes: switch one seasonal theme on or off, pick its dates and its banner message. */
export function FestiveThemeForm({ season, current, live }: { season: Season; current: Festive; live: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [pending, start] = useTransition();
  const datesError = value.ends_on < value.starts_on ? "La fin doit être après le début." : undefined;
  const unchanged = value.enabled === current.enabled && value.starts_on === current.starts_on && value.ends_on === current.ends_on && value.message === current.message;

  const save = () => start(async () => {
    const result = await saveSeasonTheme(season, value);
    if (!result.ok) toast.error(result.error);
    else { toast.success(result.message); router.refresh(); }
  });

  return (
    <Panel
      title={SEASONS[season].label}
      description={SEASONS[season].description}
      actions={live ? <span className="rounded-full bg-[#e7f6ec] px-2.5 py-1 text-xs font-medium text-[#1f6b3a]">Affiché aujourd&apos;hui</span> : undefined}
    >
      <div className="flex items-center justify-between gap-4 rounded-xl border border-[#e9e4da] bg-white px-4 py-3.5">
        <label htmlFor={`${season}-enabled`} className="min-w-0 cursor-pointer">
          <span className="block text-sm font-medium text-[#25221d]">Activer le thème</span>
          <span className="text-muted-foreground block text-xs">Désactivé, le site garde son apparence habituelle même pendant ces dates.</span>
        </label>
        <Switch id={`${season}-enabled`} checked={value.enabled} onCheckedChange={(enabled) => setValue({ ...value, enabled })} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Début">
          <Input type="date" required value={value.starts_on} onChange={(e) => setValue({ ...value, starts_on: e.target.value })} disabled={!value.enabled} />
        </Field>
        <Field label="Fin (incluse)" error={datesError}>
          <Input type="date" required value={value.ends_on} onChange={(e) => setValue({ ...value, ends_on: e.target.value })} disabled={!value.enabled} />
        </Field>
        <Field label="Message du bandeau" optional hint="Laissez vide pour le message par défaut. {année} est remplacé par l'année à venir." className="sm:col-span-2">
          <Input maxLength={160} value={value.message} placeholder={SEASONS[season].message} onChange={(e) => setValue({ ...value, message: e.target.value })} disabled={!value.enabled} />
        </Field>
      </div>
      <div className="mt-5 flex justify-end">
        <Button type="button" disabled={pending || unchanged || !!datesError || !value.starts_on || !value.ends_on} onClick={save}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </Panel>
  );
}
