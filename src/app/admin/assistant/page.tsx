import Link from "next/link";
import type { ReactNode } from "react";
import { Headset, KeyRound, Timer, Wallet, type LucideIcon } from "lucide-react";
import { EricSettingsForm } from "@/components/admin/eric-settings-form";
import { EricActionQueue } from "@/components/admin/eric-action-queue";
import { EricProductVectorIndexer } from "@/components/admin/eric-product-vector-indexer";
import { getProductEmbeddingModels, getProductEmbeddingStats } from "@/app/actions/product-embeddings";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { monthlySpend, monthStartUtc, sessionMinutes } from "@/lib/eric/budget";
import { ERIC_DEFAULT_MODEL, ERIC_TOOLS, isEricToolName } from "@/lib/eric/config";
import { ericApiKeyConfigured, getEricSettings } from "@/lib/eric/server";
import { createClient } from "@/lib/supabase/server";
import { getOpenRouterModels } from "@/lib/openrouter-models";
import { cn } from "@/lib/utils";

export const metadata = { title: "Assistant vocal" };

const END_REASON: Record<string, string> = { user: "Raccroché", timeout: "Durée maximale", error: "Erreur", disconnected: "Déconnexion" };
const TABS = [
  { value: "activite", label: "Activité" },
  { value: "reglages", label: "Réglages" },
  { value: "catalogue", label: "Recherche catalogue" },
] as const;
type Tab = (typeof TABS)[number]["value"];

function Stat({ icon: Icon, label, value, hint, tone, children }: { icon: LucideIcon; label: string; value: ReactNode; hint?: ReactNode; tone?: string; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3 bg-[#fffefa] px-5 py-4">
      <span className="bg-brass/10 flex size-9 shrink-0 items-center justify-center rounded-lg"><Icon className="text-brass size-[1.1rem]" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className={cn("truncate text-xl font-semibold tabular-nums", tone)}>{value}</p>
        {hint ? <p className="text-muted-foreground truncate text-xs">{hint}</p> : null}
        {children}
      </div>
    </div>
  );
}

export default async function AdminEricPage({ searchParams }: PageProps<"/admin/assistant">) {
  const requested = (await searchParams).onglet;
  const tab: Tab = TABS.find((item) => item.value === requested)?.value ?? "activite";
  const db = await createClient();
  const [settings, { data: sessions }, { data: month }] = await Promise.all([
    getEricSettings(db),
    db.from("eric_sessions").select("id, admin_id, page_path, started_at, duration_seconds, tools_used, estimated_cost_eur, end_reason").order("started_at", { ascending: false }).limit(20),
    db.from("eric_sessions").select("started_at, ended_at, max_minutes, estimated_cost_eur").gte("started_at", monthStartUtc()),
  ]);

  if (!settings) {
    return (
      <>
        <AdminHeader title="Assistant vocal" />
        <Panel><p className="text-sm">Les tables de l&apos;assistant vocal sont absentes : appliquez la migration <code>20261201000017_eric_assistant.sql</code>.</p></Panel>
      </>
    );
  }

  await db.rpc("expire_eric_action_requests");
  const { data: actionRequests } = await db.from("eric_action_requests")
    .select("id,action_type,summary,payload,status,created_at,expires_at,result,error")
    .order("created_at", { ascending: false }).limit(10);
  const pendingActions = (actionRequests ?? []).filter((item) => item.status === "pending").length;

  // Model list and current fallback, only needed by the settings tab.
  const [catalog, fallbackSearchModel] = tab === "reglages"
    ? await Promise.all([
        getOpenRouterModels(),
        Promise.all([
          db.from("company_settings").select("cms_ai_model").eq("id", 1).maybeSingle(),
          db.from("seo_settings").select("openrouter_model").eq("id", 1).maybeSingle(),
        ]).then(([company, seo]) => company.data?.cms_ai_model ?? seo.data?.openrouter_model ?? ""),
      ])
    : [{ models: [] }, ""];

  const keyConfigured = ericApiKeyConfigured();
  const spent = monthlySpend(month ?? [], Number(settings.cost_per_minute_eur));
  const budget = Number(settings.monthly_budget_eur);
  const percent = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 100;
  const minutes = Math.round((month ?? []).reduce((total, session) => total + sessionMinutes(session), 0));

  return (
    <>
      <AdminHeader
        title={`${settings.assistant_name} — technicien vocal`}
        description="Assistant vocal Gemini Live réservé aux administrateurs : bouton flottant en bas à droite du back-office et en bas à gauche du site."
      />

      <div className="grid gap-px overflow-hidden rounded-2xl border border-[#e9e4da] bg-[#efebe3] shadow-[0_5px_22px_rgba(27,24,18,0.035)] sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Headset} label="État" tone={settings.enabled && keyConfigured ? "text-emerald-700" : "text-muted-foreground"}
          value={settings.enabled ? (keyConfigured ? "Actif" : "Clé manquante") : "Désactivé"}
          hint={<span className="font-mono">{settings.model || ERIC_DEFAULT_MODEL} · {settings.voice}</span>} />
        <Stat icon={KeyRound} label="Clé GEMINI_API_KEY" tone={keyConfigured ? "text-emerald-700" : "text-amber-800"}
          value={keyConfigured ? "Configurée" : "Absente"} hint="Jamais envoyée au navigateur" />
        <Stat icon={Timer} label="Minutes ce mois-ci" value={minutes} hint={`${(month ?? []).length} session(s)`} />
        <Stat icon={Wallet} label="Budget estimé du mois" value={<>{spent.toFixed(2)} €<span className="text-muted-foreground text-sm font-normal"> / {budget.toFixed(2)} €</span></>}>
          <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full" role="progressbar" aria-label={`Budget de ${settings.assistant_name} consommé`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <div className={cn("h-full rounded-full", percent >= 90 ? "bg-destructive" : "bg-brass")} style={{ width: `${percent}%` }} />
          </div>
        </Stat>
      </div>

      <nav aria-label={`Sections de ${settings.assistant_name}`} className="mt-8 mb-6 flex gap-1 overflow-x-auto border-b border-[#e9e4da]">
        {TABS.map((item) => (
          <Link key={item.value} href={item.value === "activite" ? "/admin/assistant" : `/admin/assistant?onglet=${item.value}`} scroll={false}
            aria-current={tab === item.value ? "page" : undefined}
            className={cn("-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              tab === item.value ? "border-brass text-[#201e19]" : "text-muted-foreground border-transparent hover:text-[#201e19]")}>
            {item.label}
            {item.value === "activite" && pendingActions ? <span className="bg-brass text-ink rounded-full px-1.5 text-[0.68rem] font-semibold tabular-nums">{pendingActions}</span> : null}
          </Link>
        ))}
      </nav>

      {tab === "activite" ? <ActivityTab name={settings.assistant_name} sessions={sessions ?? []} actionRequests={actionRequests ?? []} db={db} /> : null}

      {tab === "reglages" ? (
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
            }}
            searchModels={catalog.models}
            fallbackSearchModel={fallbackSearchModel}
            openRouterConfigured={Boolean(process.env.OPENROUTER_API_KEY)}
          />
      ) : null}

      {tab === "catalogue" ? <CatalogueTab name={settings.assistant_name} /> : null}
    </>
  );
}

type Db = Awaited<ReturnType<typeof createClient>>;

async function ActivityTab({ name, sessions, actionRequests, db }: {
  name: string;
  sessions: { id: string; admin_id: string; page_path: string; started_at: string; duration_seconds: number | null; tools_used: string[]; estimated_cost_eur: number | string | null; end_reason: string | null }[];
  actionRequests: Parameters<typeof EricActionQueue>[0]["initialItems"];
  db: Db;
}) {
  const adminIds = [...new Set(sessions.map((session) => session.admin_id))];
  const { data: admins } = adminIds.length
    ? await db.from("profiles").select("id, first_name, last_name, email").in("id", adminIds)
    : { data: [] };
  const adminName = new Map((admins ?? []).map((admin) => [admin.id, [admin.first_name, admin.last_name].filter(Boolean).join(" ") || admin.email]));

  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_26rem]">
      <Panel title="Dernières sessions" description="Les 20 derniers appels. Aucun audio ni transcription n'est conservé." className="2xl:order-1">
        <DataTable head={["Date", "Administrateur", "Page", "Durée", "Outils", "Coût estimé", "Fin"]} empty={sessions.length ? undefined : "Aucune session pour l'instant."}>
          {sessions.map((session) => {
            const seconds = session.duration_seconds;
            return (
              <tr key={session.id}>
                <td className="whitespace-nowrap">{new Date(session.started_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                <td>{adminName.get(session.admin_id) ?? "—"}</td>
                <td className="text-muted-foreground max-w-48 truncate font-mono text-xs">{session.page_path}</td>
                <td className="tabular-nums">{seconds === null ? <span className="text-muted-foreground">en cours</span> : `${Math.floor(seconds / 60)} min ${seconds % 60} s`}</td>
                <td className="text-xs">{session.tools_used.filter(isEricToolName).map((tool) => ERIC_TOOLS[tool].label).join(", ") || "—"}</td>
                <td className="tabular-nums">{session.estimated_cost_eur === null ? "—" : `${Number(session.estimated_cost_eur).toFixed(2)} €`}</td>
                <td className="text-muted-foreground">{session.end_reason ? END_REASON[session.end_reason] ?? session.end_reason : "—"}</td>
              </tr>
            );
          })}
        </DataTable>
        <p className="text-muted-foreground mt-3 text-xs">Une session non clôturée (onglet fermé brutalement) est comptée à sa durée maximale dans le budget.</p>
      </Panel>
      <Panel title="Actions à valider" description={`${name} prépare, vous validez. Expiration après 15 minutes ; le stock est revérifié à la confirmation.`} className="2xl:order-2">
        <EricActionQueue initialItems={actionRequests} />
      </Panel>
    </div>
  );
}

async function CatalogueTab({ name }: { name: string }) {
  const [vectorStats, embeddingModels] = await Promise.all([getProductEmbeddingStats(), getProductEmbeddingModels()]);
  return (
    <Panel title="Recherche vectorielle du catalogue" description={`Permet à ${name} de retrouver du matériel à partir d'un usage, d'un besoin ou de synonymes, même sans le nom exact du produit.`}>
      <EricProductVectorIndexer stats={vectorStats} models={embeddingModels.models} modelsError={embeddingModels.ok ? undefined : embeddingModels.error} />
    </Panel>
  );
}
