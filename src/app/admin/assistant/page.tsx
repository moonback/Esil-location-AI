import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Headset, KeyRound, Settings2, Timer, Wallet, type LucideIcon } from "lucide-react";
import { EricActionQueue } from "@/components/admin/eric-action-queue";
import { ClearEricSessionsButton } from "@/components/admin/clear-eric-sessions-button";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { monthlySpend, monthStartUtc, sessionMinutes } from "@/lib/eric/budget";
import { ERIC_DEFAULT_MODEL, ERIC_TOOLS, isEricToolName } from "@/lib/eric/config";
import { ericApiKeyConfigured, getEricSettings } from "@/lib/eric/server";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Assistant vocal" };

const END_REASON: Record<string, string> = { user: "Raccroché", timeout: "Durée maximale", error: "Erreur", disconnected: "Déconnexion" };
// Settings tabs moved to /admin/ia; keep old links working.
const MOVED_TABS: Record<string, string> = { reglages: "/admin/ia?onglet=assistant", catalogue: "/admin/ia?onglet=catalogue" };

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
  if (typeof requested === "string" && MOVED_TABS[requested]) redirect(MOVED_TABS[requested]);
  const activeTab = requested === "sessions" ? "sessions" : "actions";
  const db = await createClient();
  const [settings, { data: sessions }, { data: month }] = await Promise.all([
    getEricSettings(db),
    db.from("eric_sessions").select("id, admin_id, mode, page_path, started_at, duration_seconds, tools_used, estimated_cost_eur, end_reason").order("started_at", { ascending: false }).limit(30),
    db.from("eric_sessions").select("started_at, ended_at, max_minutes, estimated_cost_eur").eq("mode", "voice").gte("started_at", monthStartUtc()),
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
  const [pendingActions, processedActions] = await Promise.all([
    db.from("eric_action_requests")
      .select("id,action_type,summary,payload,status,created_at,expires_at,result,error")
      .in("status", ["pending", "executing"])
      .order("created_at", { ascending: false }).limit(50),
    db.from("eric_action_requests")
      .select("id,action_type,summary,payload,status,created_at,expires_at,result,error")
      .not("status", "in", "(pending,executing)")
      .order("created_at", { ascending: false }).limit(20),
  ]);
  const actionRequests = [...(pendingActions.data ?? []), ...(processedActions.data ?? [])];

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
        actions={<Button asChild variant="outline" size="lg"><Link href="/admin/ia?onglet=assistant"><Settings2 className="size-4" /> Réglages</Link></Button>}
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

      <div className="mt-8">
        <ActivityTab name={settings.assistant_name} sessions={sessions ?? []} actionRequests={actionRequests ?? []} db={db} activeTab={activeTab} />
      </div>
    </>
  );
}

type Db = Awaited<ReturnType<typeof createClient>>;

async function ActivityTab({ name, sessions, actionRequests, db, activeTab }: {
  name: string;
  sessions: { id: string; admin_id: string; mode: string; page_path: string; started_at: string; duration_seconds: number | null; tools_used: string[]; estimated_cost_eur: number | string | null; end_reason: string | null }[];
  actionRequests: Parameters<typeof EricActionQueue>[0]["initialItems"];
  db: Db;
  activeTab: "sessions" | "actions";
}) {
  const tabs = [
    { id: "sessions" as const, label: "Dernières sessions", count: sessions.length },
    { id: "actions" as const, label: "Actions à valider", count: actionRequests.filter((item) => item.status === "pending").length },
  ];

  const adminIds = activeTab === "sessions" ? [...new Set(sessions.map((session) => session.admin_id))] : [];
  const { data: admins } = adminIds.length
    ? await db.from("profiles").select("id, first_name, last_name, email").in("id", adminIds)
    : { data: [] };
  const adminName = new Map((admins ?? []).map((admin) => [admin.id, [admin.first_name, admin.last_name].filter(Boolean).join(" ") || admin.email]));

  return (
    <div>
      <nav aria-label="Sections de l'assistant" className="mb-6 flex gap-1 overflow-x-auto border-b border-[#e9e4da]">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.id === "sessions" ? "/admin/assistant?onglet=sessions" : "/admin/assistant"}
            scroll={false}
            aria-current={activeTab === tab.id ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors",
              activeTab === tab.id
                ? "border-brass text-[#201e19]"
                : "text-muted-foreground border-transparent hover:text-[#201e19]",
            )}
          >
            {tab.label}
            <span className={cn(
              "rounded-full px-2 py-0.5 text-[0.68rem] tabular-nums",
              activeTab === tab.id ? "bg-brass/10 text-[#6f5728]" : "bg-[#efebe3] text-[#817a6e]",
            )}>{tab.count}</span>
          </Link>
        ))}
      </nav>

      {activeTab === "sessions" ? (
        <Panel title="Dernières sessions" description="Les 30 dernières sessions, vocales et écrites. Aucun audio ni transcription vocale n'est conservé ; les conversations écrites et toutes les actions le sont (ouvrez une session pour les voir)." actions={<ClearEricSessionsButton />}>
          <DataTable head={["Date", "Mode", "Administrateur", "Page", "Durée", "Outils", "Coût estimé", "Fin"]} empty={sessions.length ? undefined : "Aucune session pour l'instant."}>
            {sessions.map((session) => {
              const seconds = session.duration_seconds;
              return (
                <tr key={session.id}>
                  <td className="whitespace-nowrap"><Link href={`/admin/assistant/${session.id}`} className="underline-offset-2 hover:underline">{new Date(session.started_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</Link></td>
                  <td>{session.mode === "text" ? "Écrit" : "Vocal"}</td>
                  <td>{adminName.get(session.admin_id) ?? "—"}</td>
                  <td className="text-muted-foreground max-w-48 truncate font-mono text-xs">{session.page_path}</td>
                  <td className="tabular-nums">{session.mode === "text" ? "—" : seconds === null ? <span className="text-muted-foreground">en cours</span> : `${Math.floor(seconds / 60)} min ${seconds % 60} s`}</td>
                  <td className="text-xs">{session.tools_used.filter(isEricToolName).map((tool) => ERIC_TOOLS[tool].label).join(", ") || "—"}</td>
                  <td className="tabular-nums">{session.estimated_cost_eur === null ? "—" : `${Number(session.estimated_cost_eur).toFixed(2)} €`}</td>
                  <td className="text-muted-foreground">{session.end_reason ? END_REASON[session.end_reason] ?? session.end_reason : "—"}</td>
                </tr>
              );
            })}
          </DataTable>
          <p className="text-muted-foreground mt-3 text-xs">Une session non clôturée (onglet fermé brutalement) est comptée à sa durée maximale dans le budget.</p>
        </Panel>
      ) : (
        <Panel title="Actions à valider" description={`${name} prépare, vous validez. Expiration après 15 minutes ; le stock est revérifié à la confirmation.`}>
          <EricActionQueue initialItems={actionRequests} />
        </Panel>
      )}
    </div>
  );
}
