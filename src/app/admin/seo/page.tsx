import Link from "next/link";
import { CheckCircle2, Clock3, FileSearch, Sparkles } from "lucide-react";
import { applySeoProposal, rejectSeoProposal, runSeoAudit } from "@/app/actions/admin-seo";
import { ActionButton } from "@/components/admin/action-button";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import { OpenRouterModelSettings, type OpenRouterModelOption } from "@/components/admin/openrouter-model-settings";

export const metadata = { title: "SEO intelligent" };

const priorityLabel: Record<string, string> = {
  critical: "Critique",
  high: "Haute",
  normal: "Normale",
  low: "Basse",
};

async function getOpenRouterModels(): Promise<OpenRouterModelOption[]> {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/models", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 3600 },
    });
    if (!response.ok) return [];
    const payload = await response.json() as { data?: { id?: string; name?: string }[] };
    return (payload.data ?? [])
      .filter((model): model is { id: string; name: string } => Boolean(model.id && model.name))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .slice(0, 500);
  } catch {
    return [];
  }
}

export default async function AdminSeoPage() {
  const db = await createClient();
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
  const [models, { data: settings }, { data: runs }, { data: proposals }, { count: pendingCount }, { count: productCount }, { data: monthUsage }] = await Promise.all([
    getOpenRouterModels(),
    db.from("seo_settings").select("*").eq("id", 1).maybeSingle(),
    db.from("seo_runs").select("id, status, created_at, finished_at, products_audited, findings_count, proposals_count").order("created_at", { ascending: false }).limit(10),
    db.from("seo_proposals").select("id, product_id, field_name, current_value, proposed_value, rationale, priority, confidence, created_at").eq("status", "pending").order("created_at", { ascending: false }).limit(50),
    db.from("seo_proposals").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_active", true),
    db.from("seo_ai_usage").select("cost_eur, cost_status").gte("created_at", monthStart),
  ]);
  const monthlySpendEur = (monthUsage ?? []).filter((item) => item.cost_status === "reported").reduce((total, item) => total + Number(item.cost_eur), 0);
  const monthlyBudgetEur = Number(settings?.monthly_ai_budget_eur ?? 5);
  const aiBudgetHeld = (monthUsage ?? []).some((item) => item.cost_status !== "reported");
  const hasUnknownBlockingUsage = (monthUsage ?? []).some((item) => item.cost_status === "unknown_blocking");

  const proposalProducts = proposals?.length
    ? await db.from("products").select("id, name, slug").in("id", proposals.map((proposal) => proposal.product_id))
    : { data: [] as { id: string; name: string; slug: string }[] };
  const productById = new Map((proposalProducts.data ?? []).map((product) => [product.id, product]));
  const lastRun = runs?.[0];
  return (
    <>
      <AdminHeader
        title="SEO intelligent"
        description="Audits des fiches de matériel événementiel et propositions à valider."
        actions={<ActionButton action={runSeoAudit} size="lg"><FileSearch /> Lancer un audit</ActionButton>}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Panel>
          <div className="flex items-center gap-3">
            <FileSearch className="text-brass size-5" />
            <div><p className="text-muted-foreground text-xs">Fiches actives</p><p className="text-2xl font-semibold">{productCount ?? 0}</p></div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-center gap-3">
            <Clock3 className="text-brass size-5" />
            <div><p className="text-muted-foreground text-xs">Propositions à valider</p><p className="text-2xl font-semibold">{pendingCount ?? 0}</p></div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-center gap-3">
            <CheckCircle2 className="text-brass size-5" />
            <div><p className="text-muted-foreground text-xs">Dernier audit</p><p className="text-lg font-semibold">{lastRun ? new Date(lastRun.created_at).toLocaleString("fr-FR") : "Aucun audit"}</p></div>
          </div>
        </Panel>
      </div>

      <Panel title="Fournisseur IA — OpenRouter" className="mt-6">
        <OpenRouterModelSettings
          selectedModel={settings?.openrouter_model ?? "openai/gpt-4.1-mini"}
          models={models}
          apiKeyConfigured={Boolean(process.env.OPENROUTER_API_KEY)}
        />
        {models.length === 0 && <p className="mt-2 text-xs text-muted-foreground">Impossible de charger le catalogue OpenRouter pour le moment. Le modèle enregistré reste conservé ; réessayez plus tard.</p>}
      </Panel>

      <Panel title="Mode de fonctionnement" className="mt-6">
        <div className="flex items-start gap-3">
          <Sparkles className="text-brass mt-0.5 size-5 shrink-0" />
          <div className="space-y-1 text-sm">
            <p className="font-medium">{process.env.OPENROUTER_API_KEY ? `Génération IA active avec OpenRouter (${settings?.openrouter_model ?? "modèle par défaut"}).` : "OpenRouter configuré ; ajoutez la clé API serveur pour activer la génération IA."}</p>
            <p className="text-muted-foreground">Les propositions IA sont fondées sur les informations du catalogue. En cas d’indisponibilité OpenRouter, l’audit conserve les suggestions déterministes. Chaque modification doit être validée explicitement ; aucune publication automatique.</p>
            <p className="text-muted-foreground">Budget IA mensuel : {monthlySpendEur.toFixed(2)} € consommés sur {monthlyBudgetEur.toFixed(2)} €. Les nouveaux appels IA sont suspendus dès que le plafond est atteint ; l’audit déterministe continue.</p>
            <p className="text-muted-foreground">Limite par audit : {settings?.max_products_per_run ?? 25} fiches. Automatisation quotidienne Netlify : à configurer après validation et déploiement.</p>
            {hasUnknownBlockingUsage ? <p className="text-amber-700">Une requête IA n’a pas fourni son coût : le budget est bloqué par précaution jusqu’au mois prochain.</p> : null}
          </div>
        </div>
      </Panel>

      <Panel title="Propositions en attente" className="mt-6">
        <DataTable head={["Fiche", "Champ", "Valeur actuelle", "Proposition", "Priorité", "Action"]} empty={proposals?.length ? undefined : "Aucune proposition à valider. Lancez un audit pour analyser les fiches actives."}>
          {(proposals ?? []).map((proposal) => {
            const product = productById.get(proposal.product_id);
            return (
              <tr key={proposal.id}>
                <td className="min-w-40">
                  <Link className="font-medium hover:underline" href={product?.slug ? `/produits/${product.slug}` : "/admin/produits"} target="_blank" rel="noreferrer">{product?.name ?? "Fiche supprimée"}</Link>
                </td>
                <td className="whitespace-nowrap">{proposal.field_name === "seo_title" ? "Titre SEO" : "Description SEO"}</td>
                <td className="max-w-56 text-muted-foreground text-xs">{proposal.current_value || "Repli automatique"}</td>
                <td className="max-w-64 text-xs"><p>{proposal.proposed_value}</p><p className="text-muted-foreground mt-1">{proposal.rationale}</p></td>
                <td className="whitespace-nowrap">{priorityLabel[proposal.priority] ?? proposal.priority}</td>
                <td className="whitespace-nowrap">
                  <div className="flex flex-col gap-1">
                    <ActionButton action={applySeoProposal.bind(null, proposal.id)} size="sm" variant="outline">
                      <CheckCircle2 /> Valider et appliquer
                    </ActionButton>
                    <ActionButton action={rejectSeoProposal.bind(null, proposal.id)} size="sm" variant="ghost">
                      Rejeter
                    </ActionButton>
                  </div>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </Panel>

      <Panel title="Historique des audits" className="mt-6">
        <DataTable head={["Date", "État", "Fiches analysées", "Constats", "Propositions"]} empty={runs?.length ? undefined : "Aucun audit effectué."}>
          {(runs ?? []).map((run) => (
            <tr key={run.id}>
              <td className="whitespace-nowrap">{new Date(run.created_at).toLocaleString("fr-FR")}</td>
              <td>{run.status === "completed" ? "Terminé" : run.status === "failed" ? "Échec" : run.status === "running" ? "En cours" : "En attente"}</td>
              <td>{run.products_audited}</td>
              <td>{run.findings_count}</td>
              <td>{run.proposals_count}</td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </>
  );
}
