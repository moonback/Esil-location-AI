import Link from "next/link";
import { saveCmsAiModel } from "@/app/actions/admin-cms-ai";
import { getProductEmbeddingModels, getProductEmbeddingStats } from "@/app/actions/product-embeddings";
import { EricProductVectorIndexer } from "@/components/admin/eric-product-vector-indexer";
import { EricSettingsForm } from "@/components/admin/eric-settings-form";
import { OpenRouterModelSettings } from "@/components/admin/openrouter-model-settings";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { ericPublicPromptVersion } from "@/lib/eric/analytics";
import { ERIC_PUBLIC_TOOLS, isEricToolName } from "@/lib/eric/config";
import { ericApiKeyConfigured, getEricSettings, getGeminiChatModels } from "@/lib/eric/server";
import { getOpenRouterModels } from "@/lib/openrouter-models";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Intelligence artificielle" };

const TABS = [
  { value: "modeles", label: "Modèles" },
  { value: "assistant", label: "Assistant vocal" },
  { value: "catalogue", label: "Recherche catalogue" },
  { value: "performance", label: "Performance" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const CMS_AI_TEXTS = {
  trigger: "Modifier",
  description: "Modèle OpenRouter utilisé par « Générer avec l'IA » dans l'éditeur de pages. Tant qu'aucun n'est choisi, le modèle SEO est utilisé.",
  storage: "Le choix est enregistré dans les paramètres du site.",
};
const SEO_TEXTS = {
  trigger: "Modifier",
  description: "Configurez le modèle utilisé pour générer les propositions SEO.",
  storage: "Le choix est enregistré dans les paramètres SEO.",
};
const DEFAULT_SEO_MODEL = "openai/gpt-4.1-mini";
const DEFAULT_IMAGE_MODEL = process.env.OPENROUTER_IMAGE_MODEL ?? "google/gemini-2.5-flash-image";

function ModelRow({ title, description, models, action }: { title: string; description: string; models: string[]; action: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-muted-foreground text-xs">{description}</p>
        {models.map((model) => <code key={model} className="mt-1 block truncate text-[0.8rem] text-[#25221d]">{model}</code>)}
      </div>
      {action}
    </div>
  );
}

export default async function AdminAiPage({ searchParams }: PageProps<"/admin/ia">) {
  const requested = (await searchParams).onglet;
  const tab: Tab = TABS.find((item) => item.value === requested)?.value ?? "modeles";

  return (
    <>
      <AdminHeader title="Intelligence artificielle" description="Tous les réglages IA du site : modèles OpenRouter, assistant vocal et recherche dans le catalogue." />

      <nav aria-label="Sections de l'intelligence artificielle" className="mb-6 flex gap-1 overflow-x-auto border-b border-[#e9e4da]">
        {TABS.map((item) => (
          <Link key={item.value} href={item.value === "modeles" ? "/admin/ia" : `/admin/ia?onglet=${item.value}`} scroll={false}
            aria-current={tab === item.value ? "page" : undefined}
            className={cn("-mb-px border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              tab === item.value ? "border-brass text-[#201e19]" : "text-muted-foreground border-transparent hover:text-[#201e19]")}>
            {item.label}
          </Link>
        ))}
      </nav>

      {tab === "modeles" ? <ModelsTab /> : null}
      {tab === "assistant" ? <AssistantTab /> : null}
      {tab === "catalogue" ? <CatalogueTab /> : null}
      {tab === "performance" ? <PerformanceTab /> : null}
    </>
  );
}

async function ModelsTab() {
  const db = await createClient();
  const [{ data: company }, { data: seo }, catalog] = await Promise.all([
    db.from("company_settings").select("cms_ai_model, cms_ai_image_model").eq("id", 1).maybeSingle(),
    db.from("seo_settings").select("openrouter_model").eq("id", 1).maybeSingle(),
    getOpenRouterModels(),
  ]);
  const keyConfigured = Boolean(process.env.OPENROUTER_API_KEY);
  const seoModel = seo?.openrouter_model ?? DEFAULT_SEO_MODEL;
  const cmsModel = company?.cms_ai_model ?? seo?.openrouter_model ?? "";
  const imageModel = company?.cms_ai_image_model ?? DEFAULT_IMAGE_MODEL;

  return (
    <Panel title="Modèles OpenRouter" description={keyConfigured ? "Clé OPENROUTER_API_KEY configurée côté serveur." : "Clé OPENROUTER_API_KEY absente : ajoutez-la dans les secrets de l'hébergement."}>
      <div className="divide-y divide-[#efebe3]">
        <ModelRow title="SEO intelligent" description="Propositions SEO des fiches produits, catégories et pages." models={[seoModel]}
          action={<OpenRouterModelSettings selectedModel={seoModel} models={catalog.models} apiKeyConfigured={keyConfigured} texts={SEO_TEXTS} />} />
        <ModelRow title="Pages et blog" description="« Générer avec l'IA » dans l'éditeur, puis photo de couverture des articles." models={[cmsModel || `${seoModel} (modèle SEO)`, imageModel]}
          action={<OpenRouterModelSettings selectedModel={cmsModel} models={catalog.models} apiKeyConfigured={keyConfigured} save={saveCmsAiModel} texts={CMS_AI_TEXTS} image={{ selectedModel: imageModel, models: catalog.imageModels }} />} />
      </div>
    </Panel>
  );
}

async function AssistantTab() {
  const db = await createClient();
  const [settings, catalog, geminiModels, { data: company }, { data: seo }] = await Promise.all([
    getEricSettings(db),
    getOpenRouterModels(),
    getGeminiChatModels(),
    db.from("company_settings").select("cms_ai_model").eq("id", 1).maybeSingle(),
    db.from("seo_settings").select("openrouter_model").eq("id", 1).maybeSingle(),
  ]);
  if (!settings) {
    return <Panel><p className="text-sm">Les tables de l&apos;assistant vocal sont absentes : appliquez la migration <code>20261201000017_eric_assistant.sql</code>.</p></Panel>;
  }
  return (
    <EricSettingsForm
      defaults={{
        enabled: settings.enabled,
        show_on_site: settings.show_on_site,
        assistant_name: settings.assistant_name,
        model: settings.model,
        voice: settings.voice,
        language_code: settings.language_code,
        instructions: settings.instructions,
        max_session_minutes: settings.max_session_minutes,
        max_sessions_per_day: settings.max_sessions_per_day,
        monthly_budget_eur: Number(settings.monthly_budget_eur),
        cost_per_minute_eur: Number(settings.cost_per_minute_eur),
        allowed_tools: settings.allowed_tools.filter(isEricToolName),
        show_transcript: settings.show_transcript,
        search_model: settings.search_model ?? "",
        chat_model: settings.chat_model,
        // ?? defaults: the columns exist only once migration 049 is applied.
        public_chat_model: settings.public_chat_model ?? "",
        public_instructions: settings.public_instructions ?? "",
        public_greeting: settings.public_greeting ?? "",
        public_suggestions: settings.public_suggestions ?? [],
        // Migration 059.
        public_suggestions_enabled: settings.public_suggestions_enabled ?? true,
        public_allowed_tools: (settings.public_allowed_tools ?? ERIC_PUBLIC_TOOLS).filter((tool): tool is (typeof ERIC_PUBLIC_TOOLS)[number] => (ERIC_PUBLIC_TOOLS as readonly string[]).includes(tool)),
        public_messages_per_10min: settings.public_messages_per_10min ?? 20,
      }}
      searchModels={catalog.models}
      chatModels={{ google: geminiModels, openrouter: catalog.toolModels }}
      geminiConfigured={ericApiKeyConfigured()}
      fallbackSearchModel={company?.cms_ai_model ?? seo?.openrouter_model ?? ""}
      openRouterConfigured={Boolean(process.env.OPENROUTER_API_KEY)}
    />
  );
}

async function CatalogueTab() {
  const [vectorStats, embeddingModels] = await Promise.all([getProductEmbeddingStats(), getProductEmbeddingModels()]);
  return (
    <Panel title="Recherche vectorielle du catalogue" description="Permet à l'assistant vocal de retrouver du matériel à partir d'un usage, d'un besoin ou de synonymes, même sans le nom exact du produit.">
      <EricProductVectorIndexer stats={vectorStats} models={embeddingModels.models} modelsError={embeddingModels.ok ? undefined : embeddingModels.error} />
    </Panel>
  );
}

type VersionStats = { prompt_version: string | null; first_seen: string | null; turns: number; votes_up: number; votes_down: number; cart_adds: number; quote_clicks: number };
type WeakSearch = { query: string; searches: number; best_relevance: number; last_at: string };

const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)} %` : "—");
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "medium" }) : "—");

/** Public assistant over 30 days: answers, votes and conversions per prompt version, weakest searches, latest 👎 answers. */
async function PerformanceTab() {
  const db = await createClient();
  // Untyped RPCs: they come with migration 057, after the generated types.
  const rpc = db as unknown as { rpc: (name: string, args: Record<string, number>) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> };
  const [settings, stats, weak, { data: downs }] = await Promise.all([
    getEricSettings(db),
    rpc.rpc("eric_public_stats", { p_days: 30 }),
    rpc.rpc("eric_public_weak_searches", { p_days: 30, p_limit: 15 }),
    db.from("eric_answer_feedback").select("answer, updated_at").eq("vote", "down").order("updated_at", { ascending: false }).limit(5),
  ]);
  // Only a missing function means the migration is not applied; anything else is shown as is.
  if (stats.error && !["PGRST202", "42883"].includes(stats.error.code ?? "")) {
    return <Panel><p className="text-sm">Impossible de charger le suivi de l&apos;assistant public : <code>{stats.error.code} {stats.error.message}</code></p></Panel>;
  }
  if (stats.error) {
    return <Panel><p className="text-sm">Le suivi de l&apos;assistant public n&apos;est pas encore en place : appliquez la migration <code>20261203000057_eric_public_analytics.sql</code>.</p></Panel>;
  }
  const versions = (stats.data ?? []) as VersionStats[];
  const searches = (weak.data ?? []) as WeakSearch[];
  const current = settings ? ericPublicPromptVersion(settings) : null;

  return (
    <div className="space-y-6">
      <Panel title="Versions du prompt · 30 derniers jours" description="Une version change à chaque modification du prompt, des préférences publiques ou du modèle. Comparez-les à volume suffisant (quelques centaines de messages).">
        <DataTable head={["Version", "En ligne depuis", "Messages", "Avis 👍 / 👎", "Satisfaction", "Ajouts panier", "Clics devis", "Devis / message"]} empty={versions.length ? undefined : "Aucune conversation enregistrée pour l'instant."}>
          {versions.map((version) => (
            <tr key={version.prompt_version ?? "inconnue"}>
              <td className="whitespace-nowrap">
                <code className="text-[0.8rem]">{version.prompt_version ?? "avant suivi"}</code>
                {version.prompt_version === current ? <span className="bg-ink text-brass ml-2 rounded px-1.5 py-0.5 text-[10px]">Actuelle</span> : null}
              </td>
              <td className="whitespace-nowrap">{day(version.first_seen)}</td>
              <td className="tabular-nums">{version.turns}</td>
              <td className="tabular-nums">{version.votes_up} / {version.votes_down}</td>
              <td className="tabular-nums">{percent(Number(version.votes_up), Number(version.votes_up) + Number(version.votes_down))}</td>
              <td className="tabular-nums">{version.cart_adds}</td>
              <td className="tabular-nums">{version.quote_clicks}</td>
              <td className="tabular-nums">{percent(Number(version.quote_clicks), Number(version.turns))}</td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <Panel title="Recherches les moins bien servies" description="Les requêtes de l'assistant dont le meilleur produit trouvé correspondait le moins : du matériel demandé que le catalogue n'a pas, ou des fiches à mieux décrire.">
        <DataTable head={["Recherche", "Fois", "Meilleure pertinence", "Dernière fois"]} empty={searches.length ? undefined : "Aucune recherche enregistrée pour l'instant."}>
          {searches.map((search) => (
            <tr key={search.query}>
              <td className="font-medium">{search.query}</td>
              <td className="tabular-nums">{search.searches}</td>
              <td className="tabular-nums">{search.best_relevance} %</td>
              <td className="whitespace-nowrap">{day(search.last_at)}</td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <Panel title="Dernières réponses jugées peu utiles" description="À relire pour comprendre ce qui manque : produit introuvable, réponse trop longue, mauvaise question…">
        {downs?.length ? (
          <ul className="divide-y divide-[#efebe3]">
            {downs.map((down, index) => (
              <li key={index} className="py-3 first:pt-0 last:pb-0">
                <p className="text-muted-foreground text-xs">{day(down.updated_at)}</p>
                <p className="mt-1 line-clamp-4 text-sm whitespace-pre-line">{down.answer}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">Aucun avis négatif pour l&apos;instant.</p>
        )}
      </Panel>
    </div>
  );
}
