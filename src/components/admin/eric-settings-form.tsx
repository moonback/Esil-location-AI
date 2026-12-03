"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AudioLines, CalendarDays, ExternalLink, FileText, Gauge, Globe, LayoutDashboard, LifeBuoy, MessageSquareText, Package, PlugZap, Power, RotateCcw, ShieldCheck, Sparkles, Wrench,
  type LucideIcon,
} from "lucide-react";
import { saveEricSettings, testEricConnection, type EricSettingsInput } from "@/app/actions/eric";
import { ActionButton } from "@/components/admin/action-button";
import { EricVoicePicker } from "@/components/admin/eric-voice-picker";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EricChatModelPicker } from "@/components/admin/eric-chat-model-picker";
import { ERIC_DEFAULT_INSTRUCTIONS, ERIC_PUBLIC_DEFAULT_GREETING, ERIC_PUBLIC_DEFAULT_SUGGESTIONS, ERIC_PUBLIC_TOOLS, ERIC_TOOLS, ERIC_TOOL_GROUPS, type EricToolName } from "@/lib/eric/config";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "eric-disponibilite", label: "Disponibilité", icon: Power },
  { id: "eric-public", label: "Chat public", icon: MessageSquareText },
  { id: "eric-voix", label: "Voix et modèle", icon: AudioLines },
  { id: "eric-personnalite", label: "Personnalité", icon: Sparkles },
  { id: "eric-recherche", label: "Recherche internet", icon: Globe },
  { id: "eric-limites", label: "Limites et budget", icon: Gauge },
  { id: "eric-outils", label: "Outils autorisés", icon: Wrench },
] as const;
const GROUP_ICONS: Record<keyof typeof ERIC_TOOL_GROUPS, LucideIcon> = {
  catalogue: Package, commercial: FileText, locations: CalendarDays, administration: LayoutDashboard, contenu: Globe, support: LifeBuoy,
};
/** Tools that prepare a business write; it still waits for an admin click. */
const WRITE_TOOLS: readonly EricToolName[] = ["preparer_devis_brouillon", "proposer_confirmation_location", "proposer_nouveau_produit"];
const euros = (value: number) => `${value.toFixed(2).replace(".", ",")} €`;

function Card({ id, icon: Icon, title, hint, children }: { id: string; icon: LucideIcon; title: string; hint: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_5px_22px_rgba(27,24,18,0.035)]">
      <header className="flex items-start gap-3 border-b border-[#efebe3] px-5 py-4 sm:px-6">
        <span className="bg-brass/10 flex size-9 shrink-0 items-center justify-center rounded-lg"><Icon className="text-brass-deep size-[1.1rem]" aria-hidden /></span>
        <div className="min-w-0">
          <h3 id={`${id}-title`} className="text-[0.96rem] font-semibold tracking-[-0.01em] text-[#25221d]">{title}</h3>
          <p className="mt-0.5 text-xs leading-5 text-[#817a6e]">{hint}</p>
        </div>
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-medium text-[#25221d]">{label}</span>
        <span className="text-muted-foreground block text-xs">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** Input with a unit on the right; forwards the id and aria props that Field injects. */
function UnitInput({ unit, ...props }: React.ComponentProps<typeof Input> & { unit: string }) {
  return (
    <div className="relative">
      <Input {...props} className="pr-16 tabular-nums" />
      <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs">{unit}</span>
    </div>
  );
}

export function EricSettingsForm({ defaults, searchModels, chatModels, geminiConfigured, fallbackSearchModel, openRouterConfigured }: {
  defaults: EricSettingsInput;
  searchModels: { id: string; name: string }[];
  /** Written chat models per provider: Gemini text models, OpenRouter models that accept tools. */
  chatModels: { google: { id: string; name: string }[]; openrouter: { id: string; name: string }[] };
  geminiConfigured: boolean;
  /** Model used when search_model is empty (CMS, then SEO). */
  fallbackSearchModel: string;
  openRouterConfigured: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState(defaults);
  const [saved, setSaved] = useState(defaults);
  const [pending, start] = useTransition();
  const name = values.assistant_name.trim() || "Eric";
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const set = <K extends keyof EricSettingsInput>(key: K, value: EricSettingsInput[K]) => setValues((current) => ({ ...current, [key]: value }));
  const number = (key: "max_session_minutes" | "max_sessions_per_day" | "monthly_budget_eur" | "cost_per_minute_eur") =>
    (event: React.ChangeEvent<HTMLInputElement>) => set(key, Number(event.target.value.replace(",", ".")));
  const setTools = (tools: readonly string[], enabled: boolean) => {
    const names = tools as EricSettingsInput["allowed_tools"];
    set("allowed_tools", enabled ? [...new Set([...values.allowed_tools, ...names])] : values.allowed_tools.filter((tool) => !names.includes(tool)));
  };

  const sessionCost = values.max_session_minutes * values.cost_per_minute_eur;
  const sessionsInBudget = sessionCost > 0 ? Math.floor(values.monthly_budget_eur / sessionCost) : null;
  const instructionsPercent = Math.min(100, (values.instructions.length / 4000) * 100);

  return (
    <form
      className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          // Blank suggestion lines are kept while typing (to allow a new line) and dropped on save.
          const clean = { ...values, public_suggestions: values.public_suggestions.map((s) => s.trim()).filter(Boolean) };
          const result = await saveEricSettings(clean);
          if (!result.ok) toast.error(result.error);
          else { toast.success(result.message); setValues(clean); setSaved(clean); router.refresh(); }
        });
      }}
    >
      <nav aria-label="Sections des réglages" className="hidden lg:block">
        <ul className="sticky top-24 space-y-0.5">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <a href={`#${id}`} className="text-muted-foreground flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-[#f4f0e7] hover:text-[#201e19]">
                <Icon className="size-4" aria-hidden />{label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 space-y-6">
        <Card id="eric-disponibilite" icon={Power} title="Disponibilité" hint={`Où le bouton de ${name} apparaît et ce qu'il affiche pendant l'appel.`}>
          <div className="divide-y divide-[#efebe3] overflow-hidden rounded-xl border border-[#e9e4da]">
            <Toggle id="eric-enabled" label={`Activer ${name}`} hint="Affiche le bouton dans l'en-tête pour les administrateurs." checked={values.enabled} onChange={(v) => set("enabled", v)} />
            <Toggle id="eric-transcript" label="Afficher la transcription" hint="Texte en direct, jamais enregistré." checked={values.show_transcript} onChange={(v) => set("show_transcript", v)} />
          </div>
        </Card>

        <Card id="eric-public" icon={MessageSquareText} title="Chat public" hint={`Page /assistant ouverte à tous les visiteurs : écrit uniquement, sans vocal ni action, rien n'est enregistré.`}>
          <div className="space-y-5">
            <div className="overflow-hidden rounded-xl border border-[#e9e4da]">
              <Toggle id="eric-site" label="Activer le chat public" hint={values.enabled ? `Désactivé, la page renvoie « introuvable » et le bouton ${name} disparaît du site.` : `Nécessite aussi « Activer ${name} ».`} checked={values.show_on_site} onChange={(v) => set("show_on_site", v)} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Titre d'accueil" optional hint={`Vide = « ${ERIC_PUBLIC_DEFAULT_GREETING} »`}>
                <Input maxLength={120} placeholder={ERIC_PUBLIC_DEFAULT_GREETING} value={values.public_greeting} onChange={(e) => set("public_greeting", e.target.value)} />
              </Field>
              <Field label="Modèle du chat public" optional hint={`Vide = même modèle que le chat admin (${values.chat_model}).`}>
                <Input list="eric-public-models" className="font-mono text-[0.85rem]" placeholder={values.chat_model} value={values.public_chat_model} onChange={(e) => set("public_chat_model", e.target.value.trim())} autoComplete="off" spellCheck={false} />
              </Field>
              <datalist id="eric-public-models">
                {[...chatModels.google, ...chatModels.openrouter].map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
              </datalist>
              <Field label="Messages par visiteur" hint="Sur 10 minutes, de 1 à 200. Limite les abus et les coûts.">
                <UnitInput unit="/ 10 min" type="number" min={1} max={200} value={values.public_messages_per_10min} onChange={(e) => set("public_messages_per_10min", Number(e.target.value))} />
              </Field>
            </div>
            <Toggle id="eric-suggestions" label="Afficher les suggestions" hint="Boutons proposés sous le champ de saisie, sur l'écran d'accueil de l'assistant. Désactivé, aucune suggestion n'est affichée, ni personnalisée ni par défaut." checked={values.public_suggestions_enabled} onChange={(v) => set("public_suggestions_enabled", v)} />
            <Field label="Suggestions" optional hint="Une par ligne, 6 au maximum. Vide = suggestions par défaut.">
              <Textarea rows={4} disabled={!values.public_suggestions_enabled} placeholder={ERIC_PUBLIC_DEFAULT_SUGGESTIONS.map((suggestion) => suggestion.label).join("\n")} value={values.public_suggestions.join("\n")} onChange={(e) => set("public_suggestions", e.target.value.split("\n").slice(0, 6))} />
            </Field>
            <Field label="Consignes pour les visiteurs" optional hint="Ton, informations à mettre en avant… Elles s'ajoutent aux règles obligatoires (catalogue seulement, aucune donnée interne), qu'elles ne remplacent pas.">
              <Textarea rows={4} maxLength={2000} value={values.public_instructions} onChange={(e) => set("public_instructions", e.target.value)} />
            </Field>
            <fieldset className="overflow-hidden rounded-xl border border-[#e9e4da]">
              <legend className="sr-only">Outils du chat public</legend>
              <p className="border-b border-[#efebe3] bg-[#faf8f3] px-4 py-3 text-sm font-semibold text-[#25221d]">Outils de consultation <span className="text-muted-foreground text-xs font-normal tabular-nums">{values.public_allowed_tools.length}/{ERIC_PUBLIC_TOOLS.length}</span></p>
              <ul className="divide-y divide-[#f2eee6]">
                {ERIC_PUBLIC_TOOLS.map((tool) => (
                  <li key={tool}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-[#faf8f3]">
                      <input type="checkbox" className="size-4 shrink-0 accent-[var(--brass)]" checked={values.public_allowed_tools.includes(tool)} onChange={(e) => set("public_allowed_tools", e.target.checked ? [...values.public_allowed_tools, tool] : values.public_allowed_tools.filter((t) => t !== tool))} />
                      <span className={cn("min-w-0 flex-1", values.public_allowed_tools.includes(tool) ? "text-[#25221d]" : "text-muted-foreground")}>{ERIC_TOOLS[tool].label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <a href="/assistant" target="_blank" rel="noopener" className="text-brass-deep inline-flex items-center gap-1.5 text-sm font-medium underline-offset-2 hover:underline">Voir la page publique <ExternalLink className="size-3.5" aria-hidden /></a>
          </div>
        </Card>

        <Card id="eric-voix" icon={AudioLines} title="Voix et modèle" hint={`Le modèle Gemini Live utilisé, la langue parlée et le timbre de ${name}.`}>
          <div className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Modèle Gemini Live" hint="Par défaut : gemini-3.8-live."><Input className="font-mono text-[0.85rem]" value={values.model} onChange={(e) => set("model", e.target.value)} /></Field>
              <Field label="Langue" hint="Code de langue, ex. fr-FR."><Input className="font-mono text-[0.85rem]" value={values.language_code} onChange={(e) => set("language_code", e.target.value)} /></Field>
              <EricChatModelPicker value={values.chat_model} onChange={(model) => set("chat_model", model)} models={chatModels} configured={{ google: geminiConfigured, openrouter: openRouterConfigured }} />
            </div>
            <EricVoicePicker name={name} value={values.voice} onChange={(v) => set("voice", v)} />
          </div>
        </Card>

        <Card id="eric-personnalite" icon={Sparkles} title="Personnalité" hint="Nom de l'assistant et consignes ajoutées à ses règles obligatoires, qu'elles ne peuvent pas remplacer.">
          <div className="space-y-5">
            <Field label="Nom de l'assistant" hint="Affiché sur le bouton de l'en-tête et utilisé pour se présenter. Par défaut : Eric.">
              <Input maxLength={40} value={values.assistant_name} onChange={(e) => set("assistant_name", e.target.value)} />
            </Field>
            <div className="space-y-2">
              <Field label="Personnalité et consignes" optional hint="Vide = consignes par défaut.">
                <Textarea rows={6} maxLength={4000} placeholder={ERIC_DEFAULT_INSTRUCTIONS.replace(/\bEric\b/g, name)} value={values.instructions} onChange={(e) => set("instructions", e.target.value)} />
              </Field>
              <div className="flex items-center gap-3" aria-hidden>
                <div className="bg-muted h-1 flex-1 overflow-hidden rounded-full">
                  <div className={cn("h-full rounded-full", instructionsPercent >= 90 ? "bg-amber-600" : "bg-brass")} style={{ width: `${instructionsPercent}%` }} />
                </div>
                <span className="text-muted-foreground text-xs tabular-nums">{values.instructions.length.toLocaleString("fr-FR")} / 4 000</span>
              </div>
            </div>
          </div>
        </Card>

        <Card id="eric-recherche" icon={Globe} title="Recherche internet et rédaction" hint={`Modèle OpenRouter utilisé quand ${name} cherche un matériel sur internet et rédige la fiche produit optimisée pour le référencement.`}>
          <div className="space-y-4">
            <Field label="Modèle IA" optional hint={searchModels.length ? `${searchModels.length} modèles OpenRouter : tapez pour filtrer (ex. gemini, gpt, claude). Vide = modèle par défaut.` : "Catalogue OpenRouter injoignable : saisissez l'identifiant exact (ex. google/gemini-4-neon)."}>
              <Input list="eric-search-models" className="font-mono text-[0.85rem]" placeholder={fallbackSearchModel || "fournisseur/modele"} value={values.search_model} onChange={(e) => set("search_model", e.target.value.trim())} autoComplete="off" spellCheck={false} />
            </Field>
            <datalist id="eric-search-models">
              {searchModels.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
            </datalist>
            <div className="grid gap-2 text-xs leading-5 text-[#5f584c] sm:grid-cols-2">
              <p className="rounded-xl bg-[#f6f2e9] px-4 py-3">
                <span className="text-muted-foreground block">Modèle utilisé</span>
                <code className="text-[0.8rem] font-medium text-[#25221d]">{values.search_model || fallbackSearchModel || "aucun"}</code>
                {values.search_model ? null : <span className="block">Par défaut : modèle des pages (onglet Modèles), sinon celui du SEO.</span>}
              </p>
              <p className="rounded-xl bg-[#f6f2e9] px-4 py-3">
                <span className="text-muted-foreground block">Clé OPENROUTER_API_KEY</span>
                <span className={cn("font-medium", openRouterConfigured ? "text-emerald-700" : "text-amber-800")}>{openRouterConfigured ? "Configurée" : "Absente : recherche et rédaction indisponibles"}</span>
              </p>
            </div>
            {values.search_model && searchModels.length && !searchModels.some((model) => model.id === values.search_model) ? (
              <p className="text-xs text-amber-800" role="status">Ce modèle n&apos;est pas dans le catalogue OpenRouter actuel : vérifiez l&apos;identifiant.</p>
            ) : null}
            <p className="text-muted-foreground text-xs">Choisissez un modèle rapide : la recherche et la rédaction se font pendant l&apos;appel. Le coût est facturé par OpenRouter, en plus du budget Gemini.</p>
          </div>
        </Card>

        <Card id="eric-limites" icon={Gauge} title="Limites et budget" hint="Garde-fous de consommation. Le bouton est bloqué une fois le budget du mois atteint.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Durée maximale d'une session" hint="De 1 à 15 minutes."><UnitInput unit="min" type="number" min={1} max={15} value={values.max_session_minutes} onChange={number("max_session_minutes")} /></Field>
            <Field label="Sessions par admin et par jour" hint="De 1 à 200."><UnitInput unit="/ jour" type="number" min={1} max={200} value={values.max_sessions_per_day} onChange={number("max_sessions_per_day")} /></Field>
            <Field label="Budget mensuel" hint="Plafond des dépenses estimées."><UnitInput unit="€ / mois" inputMode="decimal" value={values.monthly_budget_eur} onChange={number("monthly_budget_eur")} /></Field>
            <Field label="Coût estimé par minute" hint="Selon la grille tarifaire Google."><UnitInput unit="€ / min" inputMode="decimal" value={values.cost_per_minute_eur} onChange={number("cost_per_minute_eur")} /></Field>
          </div>
          <p className="mt-5 rounded-xl bg-[#f6f2e9] px-4 py-3 text-xs leading-5 text-[#5f584c]" role="status">
            {sessionsInBudget === null
              ? "Coût par minute à zéro : le budget ne limite pas les sessions."
              : <>Une session complète coûte au plus <strong className="text-[#25221d] tabular-nums">{euros(sessionCost)}</strong>, soit environ <strong className="text-[#25221d] tabular-nums">{sessionsInBudget}</strong> session(s) complète(s) dans le budget du mois.</>}
          </p>
        </Card>

        <Card id="eric-outils" icon={Wrench} title="Outils autorisés" hint={`${values.allowed_tools.length} / ${Object.keys(ERIC_TOOLS).length} activés. Les opérations préparées par ${name} attendent toujours votre validation.`}>
          <p className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#e9e4da] px-4 py-3 text-xs leading-5 text-[#5f584c]">
            <Globe className="text-brass-deep mt-0.5 size-4 shrink-0" aria-hidden />
            <span><strong className="text-[#25221d]">Accès à internet.</strong> Avec « Rechercher sur internet », {name} identifie un matériel, une marque ou un modèle qu&apos;il ne connaît pas (modèle choisi dans <a href="#eric-recherche" className="underline underline-offset-2">Recherche internet</a>).</span>
          </p>
          <div className="grid gap-4 xl:grid-cols-2">
            {(Object.entries(ERIC_TOOL_GROUPS) as [keyof typeof ERIC_TOOL_GROUPS, (typeof ERIC_TOOL_GROUPS)[keyof typeof ERIC_TOOL_GROUPS]][]).map(([key, group]) => {
              const Icon = GROUP_ICONS[key];
              const count = group.tools.filter((tool) => values.allowed_tools.includes(tool)).length;
              const all = count === group.tools.length;
              return (
                <fieldset key={key} className="overflow-hidden rounded-xl border border-[#e9e4da]">
                  <legend className="sr-only">{group.label}</legend>
                  <div className="flex items-center justify-between gap-3 border-b border-[#efebe3] bg-[#faf8f3] px-4 py-3">
                    <span className="flex min-w-0 items-center gap-2.5" aria-hidden>
                      <Icon className="text-brass-deep size-4 shrink-0" />
                      <span className="truncate text-sm font-semibold text-[#25221d]">{group.label}</span>
                      <span className="text-muted-foreground text-xs tabular-nums">{count}/{group.tools.length}</span>
                    </span>
                    <Switch checked={all} onCheckedChange={(v) => setTools(group.tools, v)} aria-label={`${all ? "Désactiver" : "Activer"} tout le groupe ${group.label}`} />
                  </div>
                  <ul className="divide-y divide-[#f2eee6]">
                    {group.tools.map((tool) => {
                      const checked = values.allowed_tools.includes(tool);
                      return (
                        <li key={tool}>
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-[#faf8f3]">
                            <input type="checkbox" className="size-4 shrink-0 accent-[var(--brass)]" checked={checked} onChange={(e) => setTools([tool], e.target.checked)} />
                            <span className={cn("min-w-0 flex-1", checked ? "text-[#25221d]" : "text-muted-foreground")}>{ERIC_TOOLS[tool].label}</span>
                            {WRITE_TOOLS.includes(tool) ? (
                              <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[0.68rem] font-medium text-amber-900 ring-1 ring-amber-200">
                                <ShieldCheck className="size-3" aria-hidden />Validation
                              </span>
                            ) : null}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>
              );
            })}
          </div>
        </Card>

        <div className={cn(
          "sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 shadow-[0_12px_32px_rgba(27,24,18,0.12)] backdrop-blur transition-colors duration-200 sm:px-5",
          dirty ? "border-[#3a352c] bg-[#1b1915]/95 text-[#f7f3ea]" : "border-[#e9e4da] bg-[#fffefa]/95",
        )}>
          <p className="mr-auto flex items-center gap-2 text-xs font-medium" role="status">
            <span className={cn("size-2 rounded-full", dirty ? "bg-brass" : "bg-emerald-600")} aria-hidden />
            {dirty ? "Modifications non enregistrées" : "Tous les réglages sont enregistrés"}
          </p>
          {dirty ? (
            <Button type="button" variant="ghost" size="sm" className="text-[#f7f3ea] hover:bg-white/10 hover:text-white active:scale-[0.97]" onClick={() => setValues(saved)}>
              <RotateCcw /> Annuler
            </Button>
          ) : (
            <ActionButton action={testEricConnection} variant="outline" size="sm"><PlugZap /> Tester la connexion</ActionButton>
          )}
          <Button type="submit" size="sm" className="active:scale-[0.97]" disabled={pending || !dirty}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>
        </div>
      </div>
    </form>
  );
}
