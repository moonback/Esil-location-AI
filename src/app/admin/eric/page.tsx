import { Headset, KeyRound, Timer, Wallet } from "lucide-react";
import { EricSettingsForm } from "@/components/admin/eric-settings-form";
import { EricActionQueue } from "@/components/admin/eric-action-queue";
import { EricProductVectorIndexer } from "@/components/admin/eric-product-vector-indexer";
import { getProductEmbeddingModels, getProductEmbeddingStats } from "@/app/actions/product-embeddings";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { monthlySpend, monthStartUtc, sessionMinutes } from "@/lib/eric/budget";
import { ERIC_DEFAULT_MODEL, ERIC_TOOLS, isEricToolName } from "@/lib/eric/config";
import { ericApiKeyConfigured, getEricSettings } from "@/lib/eric/server";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Eric — technicien vocal" };

const END_REASON: Record<string, string> = { user: "Raccroché", timeout: "Durée maximale", error: "Erreur", disconnected: "Déconnexion" };

export default async function AdminEricPage() {
  const db = await createClient();
  const [settings, { data: sessions }, { data: month }, vectorStats, embeddingModels] = await Promise.all([
    getEricSettings(db),
    db.from("eric_sessions").select("id, admin_id, page_path, started_at, duration_seconds, tools_used, estimated_cost_eur, end_reason").order("started_at", { ascending: false }).limit(20),
    db.from("eric_sessions").select("started_at, ended_at, max_minutes, estimated_cost_eur").gte("started_at", monthStartUtc()),
    getProductEmbeddingStats(),
    getProductEmbeddingModels(),
  ]);

  if (!settings) {
    return (
      <>
        <AdminHeader title="Eric — technicien vocal" />
        <Panel><p className="text-sm">Les tables d&apos;Eric sont absentes : appliquez la migration <code>20261201000017_eric_assistant.sql</code>.</p></Panel>
      </>
    );
  }

  const actionDb = db;
  await actionDb.rpc("expire_eric_action_requests");
  const { data: actionRequests } = await actionDb.from("eric_action_requests")
    .select("id,action_type,summary,status,created_at,expires_at,result,error")
    .order("created_at", { ascending: false }).limit(10);

  const adminIds = [...new Set((sessions ?? []).map((session) => session.admin_id))];
  const { data: admins } = adminIds.length
    ? await db.from("profiles").select("id, first_name, last_name, email").in("id", adminIds)
    : { data: [] };
  const adminName = new Map((admins ?? []).map((admin) => [admin.id, [admin.first_name, admin.last_name].filter(Boolean).join(" ") || admin.email]));

  const keyConfigured = ericApiKeyConfigured();
  const spent = monthlySpend(month ?? [], Number(settings.cost_per_minute_eur));
  const budget = Number(settings.monthly_budget_eur);
  const percent = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 100;
  const minutes = Math.round((month ?? []).reduce((total, session) => total + sessionMinutes(session), 0));

  return (
    <>
      <AdminHeader title="Eric — technicien vocal" description="Assistant vocal Gemini Live réservé aux administrateurs : bouton flottant en bas à gauche du site et du back-office." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel>
          <div className="flex items-start gap-3">
            <Headset className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="text-muted-foreground text-xs">État</p>
              <p className={cn("text-2xl font-semibold", settings.enabled && keyConfigured ? "text-emerald-700" : "text-muted-foreground")}>{settings.enabled ? (keyConfigured ? "Actif" : "Clé manquante") : "Désactivé"}</p>
              <p className="text-muted-foreground font-mono text-xs">{settings.model || ERIC_DEFAULT_MODEL}</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-start gap-3">
            <KeyRound className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="text-muted-foreground text-xs">Clé serveur GEMINI_API_KEY</p>
              <p className={cn("text-2xl font-semibold", keyConfigured ? "text-emerald-700" : "text-amber-800")}>{keyConfigured ? "Configurée" : "Absente"}</p>
              <p className="text-muted-foreground text-xs">Jamais envoyée au navigateur</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-start gap-3">
            <Timer className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="text-muted-foreground text-xs">Minutes ce mois-ci</p>
              <p className="text-2xl font-semibold tabular-nums">{minutes}</p>
              <p className="text-muted-foreground text-xs">{(month ?? []).length} session(s)</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-start gap-3">
            <Wallet className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground text-xs">Budget estimé du mois</p>
              <p className="text-2xl font-semibold tabular-nums">{spent.toFixed(2)} €<span className="text-muted-foreground text-sm font-normal"> / {budget.toFixed(2)} €</span></p>
              <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full" role="progressbar" aria-label="Budget d'Eric consommé" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                <div className={cn("h-full rounded-full", percent >= 90 ? "bg-destructive" : "bg-brass")} style={{ width: `${percent}%` }} />
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Recherche vectorielle du catalogue" description="Indexation sémantique du matériel pour améliorer les réponses et suggestions d’Eric." className="mt-6">
        <p className="text-muted-foreground mb-4 text-sm">La recherche sémantique permet à Eric de retrouver du matériel à partir d&apos;un usage, d&apos;un besoin ou de synonymes, même sans reprendre le nom exact du produit.</p>
        <EricProductVectorIndexer stats={vectorStats} models={embeddingModels.models} modelsError={embeddingModels.ok ? undefined : embeddingModels.error} />
      </Panel>

      <Panel title="Actions préparées par Eric" description="Propositions en attente de validation manuelle par un administrateur." className="mt-6">
        <p className="text-muted-foreground mb-4 text-sm">Eric peut préparer certaines opérations, mais rien n&apos;est exécuté sans validation explicite ici. Les propositions expirent après 15 minutes. La confirmation d&apos;une location relance le contrôle de stock côté base de données.</p>
        <EricActionQueue initialItems={actionRequests ?? []} />
      </Panel>

      <Panel title="Réglages" className="mt-6">
        <EricSettingsForm
          defaults={{
            enabled: settings.enabled,
            show_on_site: settings.show_on_site,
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
          }}
        />
      </Panel>

      <Panel title="Dernières sessions" className="mt-6">
        <DataTable head={["Date", "Administrateur", "Page", "Durée", "Outils", "Coût estimé", "Fin"]} empty={sessions?.length ? undefined : "Aucune session pour l&apos;instant."}>
          {(sessions ?? []).map((session) => {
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
        <p className="text-muted-foreground mt-3 text-xs">Aucun enregistrement audio ni transcription n&apos;est conservé. Une session non clôturée (onglet fermé brutalement) est comptée à sa durée maximale dans le budget.</p>
      </Panel>
    </>
  );
}
