"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PlugZap } from "lucide-react";
import { saveEricSettings, testEricConnection, type EricSettingsInput } from "@/app/actions/eric";
import { ActionButton } from "@/components/admin/action-button";
import { EricVoicePicker } from "@/components/admin/eric-voice-picker";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ERIC_DEFAULT_INSTRUCTIONS, ERIC_TOOLS, ERIC_TOOL_GROUPS } from "@/lib/eric/config";
import { cn } from "@/lib/utils";

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"><label htmlFor={id} className="cursor-pointer"><span className="block text-sm font-medium">{label}</span><span className="text-muted-foreground block text-xs">{hint}</span></label><Switch id={id} checked={checked} onCheckedChange={onChange} /></div>;
}

/** Settings row: title and explanation on the left, controls on the right (stacked on mobile). */
function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-[#efebe3] py-7 first:border-t-0 first:pt-0 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h3 className="text-sm font-semibold text-[#25221d]">{title}</h3>
        <p className="text-muted-foreground mt-1 text-xs leading-5">{hint}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function EricSettingsForm({ defaults }: { defaults: EricSettingsInput }) {
  const router = useRouter();
  const [values,setValues]=useState(defaults);
  const [saved,setSaved]=useState(defaults);
  const [pending,start]=useTransition();
  const name=values.assistant_name.trim()||"Eric";
  const dirty=JSON.stringify(values)!==JSON.stringify(saved);
  const set=<K extends keyof EricSettingsInput>(key:K,value:EricSettingsInput[K])=>setValues(current=>({...current,[key]:value}));
  const number=(key:"max_session_minutes"|"max_sessions_per_day"|"monthly_budget_eur"|"cost_per_minute_eur")=>(event:React.ChangeEvent<HTMLInputElement>)=>set(key,Number(event.target.value.replace(",",".")));
  const toggleGroup=(tools:readonly string[],enabled:boolean)=>{
    const names=tools as EricSettingsInput["allowed_tools"];
    set("allowed_tools",enabled?[...new Set([...values.allowed_tools,...names])]:values.allowed_tools.filter(name=>!names.includes(name)));
  };
  return (
    <form onSubmit={event=>{event.preventDefault();start(async()=>{const result=await saveEricSettings(values);if(!result.ok)toast.error(result.error);else{toast.success(result.message);setSaved(values);router.refresh();}});}}>
      <Section title="Disponibilité" hint={`Où le bouton de ${name} apparaît et ce qu'il affiche pendant l'appel.`}>
        <div className="divide-y divide-[#efebe3] rounded-xl border border-[#e9e4da] px-4 py-3">
          <Toggle id="eric-enabled" label={`Activer ${name}`} hint="Affiche le bouton dans l'en-tête pour les administrateurs." checked={values.enabled} onChange={v=>set("enabled",v)}/>
          <Toggle id="eric-site" label="Aussi sur le site public" hint="Toujours réservé aux administrateurs connectés." checked={values.show_on_site} onChange={v=>set("show_on_site",v)}/>
          <Toggle id="eric-transcript" label="Afficher la transcription" hint="Texte en direct, jamais enregistré." checked={values.show_transcript} onChange={v=>set("show_transcript",v)}/>
        </div>
      </Section>

      <Section title="Voix et modèle" hint={`Le modèle Gemini Live utilisé, la langue parlée et le timbre de ${name}.`}>
        <div className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Modèle Gemini Live" hint="Par défaut : gemini-3.8-live."><Input value={values.model} onChange={e=>set("model",e.target.value)}/></Field>
            <Field label="Langue" hint="Code de langue, ex. fr-FR."><Input value={values.language_code} onChange={e=>set("language_code",e.target.value)}/></Field>
          </div>
          <EricVoicePicker name={name} value={values.voice} onChange={v=>set("voice",v)}/>
        </div>
      </Section>

      <Section title="Personnalité" hint="Nom de l'assistant et consignes ajoutées à ses règles obligatoires. Elles ne peuvent pas les remplacer.">
        <div className="space-y-5">
        <Field label="Nom de l'assistant" hint="Affiché sur le bouton de l'en-tête et utilisé par l'assistant pour se présenter. Par défaut : Eric."><Input maxLength={40} value={values.assistant_name} onChange={e=>set("assistant_name",e.target.value)}/></Field>
        <Field label="Personnalité et consignes" optional hint={`Vide = consignes par défaut. ${values.instructions.length} / 4 000 caractères.`}><Textarea rows={6} maxLength={4000} placeholder={ERIC_DEFAULT_INSTRUCTIONS.replace(/\bEric\b/g, values.assistant_name.trim() || "Eric")} value={values.instructions} onChange={e=>set("instructions",e.target.value)}/></Field>
        </div>
      </Section>

      <Section title="Limites et budget" hint="Garde-fous de consommation. Le bouton est bloqué une fois le budget du mois atteint.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Durée maximale d'une session" hint="De 1 à 15 minutes."><Input type="number" min={1} max={15} value={values.max_session_minutes} onChange={number("max_session_minutes")}/></Field>
          <Field label="Sessions par admin et par jour" hint="De 1 à 200."><Input type="number" min={1} max={200} value={values.max_sessions_per_day} onChange={number("max_sessions_per_day")}/></Field>
          <Field label="Budget mensuel (€)" hint="Plafond des dépenses estimées."><Input inputMode="decimal" value={values.monthly_budget_eur} onChange={number("monthly_budget_eur")}/></Field>
          <Field label="Coût estimé par minute (€)" hint="Selon la grille tarifaire Google."><Input inputMode="decimal" value={values.cost_per_minute_eur} onChange={number("cost_per_minute_eur")}/></Field>
        </div>
      </Section>

      <Section title="Outils autorisés" hint={`${values.allowed_tools.length} / ${Object.keys(ERIC_TOOLS).length} activés. Tous en lecture seule : les opérations préparées par Eric attendent votre validation.`}>
        <div className="grid gap-3 xl:grid-cols-2">
          {Object.entries(ERIC_TOOL_GROUPS).map(([key,group])=>{
            const enabled=group.tools.every(name=>values.allowed_tools.includes(name));
            const count=group.tools.filter(name=>values.allowed_tools.includes(name)).length;
            return <fieldset key={key} className="rounded-xl border border-[#e9e4da] p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <legend className="text-sm font-semibold">{group.label} <span className="text-muted-foreground ml-1 text-xs font-normal tabular-nums">{count}/{group.tools.length}</span></legend>
                <button type="button" className="text-brass text-xs font-medium underline-offset-2 hover:underline" onClick={()=>toggleGroup(group.tools,!enabled)}>{enabled?"Tout désactiver":"Tout activer"}</button>
              </div>
              <div className="space-y-1">{group.tools.map(name=><label key={name} className="hover:bg-muted/40 flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm"><input type="checkbox" className="accent-[var(--brass)] size-4" checked={values.allowed_tools.includes(name)} onChange={e=>set("allowed_tools",e.target.checked?[...values.allowed_tools,name]:values.allowed_tools.filter(tool=>tool!==name))}/>{ERIC_TOOLS[name].label}</label>)}</div>
            </fieldset>;
          })}
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-[#e9e4da] bg-[#fffefa]/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:-mb-6 sm:px-6">
        <p className={cn("mr-auto text-xs", dirty ? "font-medium text-amber-800" : "text-muted-foreground")} role="status">{dirty ? "Modifications non enregistrées" : "Tous les réglages sont enregistrés"}</p>
        <ActionButton action={testEricConnection} variant="outline"><PlugZap/> Tester la connexion</ActionButton>
        <Button type="submit" disabled={pending||!dirty}>{pending?"Enregistrement…":"Enregistrer"}</Button>
      </div>
    </form>
  );
}
