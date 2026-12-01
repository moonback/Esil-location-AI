"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PlugZap } from "lucide-react";
import { saveEricSettings, testEricConnection, type EricSettingsInput } from "@/app/actions/eric";
import { ActionButton } from "@/components/admin/action-button";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ERIC_DEFAULT_INSTRUCTIONS, ERIC_TOOLS, ERIC_TOOL_GROUPS, ERIC_VOICE_SUGGESTIONS } from "@/lib/eric/config";

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="flex items-start justify-between gap-4 rounded-lg border p-3"><label htmlFor={id} className="cursor-pointer"><span className="block text-sm font-medium">{label}</span><span className="text-muted-foreground block text-xs">{hint}</span></label><Switch id={id} checked={checked} onCheckedChange={onChange} /></div>;
}

export function EricSettingsForm({ defaults }: { defaults: EricSettingsInput }) {
  const router = useRouter();
  const [values,setValues]=useState(defaults);
  const [pending,start]=useTransition();
  const set=<K extends keyof EricSettingsInput>(key:K,value:EricSettingsInput[K])=>setValues(current=>({...current,[key]:value}));
  const number=(key:"max_session_minutes"|"max_sessions_per_day"|"monthly_budget_eur"|"cost_per_minute_eur")=>(event:React.ChangeEvent<HTMLInputElement>)=>set(key,Number(event.target.value.replace(",",".")));
  const toggleGroup=(tools:readonly string[],enabled:boolean)=>{
    const names=tools as EricSettingsInput["allowed_tools"];
    set("allowed_tools",enabled?[...new Set([...values.allowed_tools,...names])]:values.allowed_tools.filter(name=>!names.includes(name)));
  };
  return (
    <form className="space-y-6" onSubmit={event=>{event.preventDefault();start(async()=>{const result=await saveEricSettings(values);if(!result.ok)toast.error(result.error);else{toast.success(result.message);router.refresh();}});}}>
      <div className="grid gap-3 md:grid-cols-3">
        <Toggle id="eric-enabled" label="Activer Eric" hint="Affiche le bouton flottant pour les administrateurs." checked={values.enabled} onChange={v=>set("enabled",v)}/>
        <Toggle id="eric-site" label="Aussi sur le site public" hint="Toujours réservé aux administrateurs connectés." checked={values.show_on_site} onChange={v=>set("show_on_site",v)}/>
        <Toggle id="eric-transcript" label="Afficher la transcription" hint="Texte en direct, jamais enregistré." checked={values.show_transcript} onChange={v=>set("show_transcript",v)}/>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <Field label="Modèle Gemini Live" hint="Par défaut : gemini-3.8-live."><Input value={values.model} onChange={e=>set("model",e.target.value)}/></Field>
        <Field label="Voix" hint="Nom d'une voix proposée par l'API."><Input list="eric-voices" value={values.voice} onChange={e=>set("voice",e.target.value)}/></Field>
        <datalist id="eric-voices">{ERIC_VOICE_SUGGESTIONS.map(v=><option key={v} value={v}/>)}</datalist>
        <Field label="Langue" hint="Code de langue, ex. fr-FR."><Input value={values.language_code} onChange={e=>set("language_code",e.target.value)}/></Field>
      </div>
      <Field label="Personnalité et consignes" optional hint="Vide = consignes par défaut d'Eric. 4 000 caractères maximum."><Textarea rows={6} maxLength={4000} placeholder={ERIC_DEFAULT_INSTRUCTIONS} value={values.instructions} onChange={e=>set("instructions",e.target.value)}/></Field>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Durée maximale d'une session" hint="De 1 à 15 minutes."><Input type="number" min={1} max={15} value={values.max_session_minutes} onChange={number("max_session_minutes")}/></Field>
        <Field label="Sessions par admin et par jour" hint="De 1 à 200."><Input type="number" min={1} max={200} value={values.max_sessions_per_day} onChange={number("max_sessions_per_day")}/></Field>
        <Field label="Budget mensuel (€)" hint="Le bouton est bloqué une fois atteint."><Input inputMode="decimal" value={values.monthly_budget_eur} onChange={number("monthly_budget_eur")}/></Field>
        <Field label="Coût estimé par minute (€)" hint="Selon la grille tarifaire Google."><Input inputMode="decimal" value={values.cost_per_minute_eur} onChange={number("cost_per_minute_eur")}/></Field>
      </div>
      <fieldset className="space-y-4">
        <div><legend className="text-sm font-medium">Outils autorisés</legend><p className="text-muted-foreground mt-1 text-xs">Tous les outils ci-dessous sont en lecture seule. Les modifications métier ne sont pas exécutables par Eric à ce stade.</p></div>
        {Object.entries(ERIC_TOOL_GROUPS).map(([key,group])=>{
          const enabled=group.tools.every(name=>values.allowed_tools.includes(name));
          return <section key={key} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">{group.label}</h3><button type="button" className="text-xs text-brass underline underline-offset-2" onClick={()=>toggleGroup(group.tools,!enabled)}>{enabled?"Tout désactiver":"Tout activer"}</button></div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{group.tools.map(name=><label key={name} className="flex items-center gap-2 rounded-md bg-muted/40 px-3 py-2 text-sm"><input type="checkbox" className="accent-[var(--brass)] size-4" checked={values.allowed_tools.includes(name)} onChange={e=>set("allowed_tools",e.target.checked?[...values.allowed_tools,name]:values.allowed_tools.filter(tool=>tool!==name))}/>{ERIC_TOOLS[name].label}</label>)}</div>
          </section>;
        })}
      </fieldset>
      <div className="flex flex-wrap gap-3 border-t pt-5"><Button type="submit" size="lg" disabled={pending}>{pending?"Enregistrement…":"Enregistrer"}</Button><ActionButton action={testEricConnection} variant="outline" size="lg"><PlugZap/> Tester la connexion</ActionButton></div>
    </form>
  );
}
