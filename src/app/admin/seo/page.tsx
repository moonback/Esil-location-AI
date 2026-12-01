import Link from "next/link";
import { CheckCircle2, Clock3, FileSearch, Sparkles } from "lucide-react";
import { applySeoProposal, rejectSeoProposal } from "@/app/actions/admin-seo";
import { ActionButton } from "@/components/admin/action-button";
import { SeoAuditLauncher } from "@/components/admin/seo-audit-launcher";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import { OpenRouterModelSettings, type OpenRouterModelOption } from "@/components/admin/openrouter-model-settings";

export const metadata = { title: "SEO intelligent" };

function plainText(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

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
    ? await db.from("products").select("id, name, slug, seo_title, seo_description, short_description, description, categories(name)").in("id", proposals.map((proposal) => proposal.product_id))
    : { data: [] as { id: string; name: string; slug: string; seo_title: string | null; seo_description: string | null; short_description: string | null; description: string | null; categories: { name: string } | null }[] };
  const productById = new Map((proposalProducts.data ?? []).map((product) => [product.id, product]));
  const lastRun = runs?.[0];
  return (
    <>
      <AdminHeader
        title="SEO intelligent"
        description="Audits des fiches de matériel événementiel et propositions à valider."
        actions={<><OpenRouterModelSettings
          selectedModel={settings?.openrouter_model ?? "openai/gpt-4.1-mini"}
          models={models}
          apiKeyConfigured={Boolean(process.env.OPENROUTER_API_KEY)}
        /><SeoAuditLauncher placement="header" /></>}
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
        {proposals?.length ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Comparez la valeur actuelle à la suggestion IA avant de décider.</p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brass/10 px-3 py-1 text-xs font-semibold text-brass">{proposals.length} à examiner</span>
                <SeoAuditLauncher placement="proposals" />
              </div>
            </div>
            <div className="space-y-4">
              {proposals.map((proposal) => {
                const product = productById.get(proposal.product_id);
                const isTitle = proposal.field_name === "seo_title";
                const liveSeoValue = isTitle ? product?.seo_title : product?.seo_description;
                const category = Array.isArray(product?.categories)
                  ? product.categories[0]?.name
                  : product?.categories?.name;
                const fallbackValue = isTitle
                  ? product ? `Location ${product.name}` : null
                  : product
                    ? plainText(product.short_description) ||
                      plainText(product.description) ||
                      `Location de ${product.name}${category ? ` (${category.toLocaleLowerCase("fr-FR")})` : ""}. Consultez les caractéristiques et demandez un devis personnalisé.`
                    : null;
                const currentDisplayValue = proposal.current_value?.trim() || liveSeoValue?.trim() || fallbackValue;
                return (
                  <article key={proposal.id} className="space-y-4 rounded-xl border border-border p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <Link className="font-semibold hover:underline" href={product?.slug ? `/produits/${product.slug}` : "/admin/produits"} target="_blank" rel="noreferrer">
                          {product?.name ?? "Fiche supprimée"}
                        </Link>
                        <p className="text-xs text-muted-foreground">{isTitle ? "Titre SEO" : "Description SEO"} · Proposition du {new Date(proposal.created_at).toLocaleDateString("fr-FR")}</p>
                      </div>
                      <span className="rounded-full border border-border px-3 py-1 text-xs font-medium">
                        Priorité {priorityLabel[proposal.priority] ?? proposal.priority}
                      </span>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <section className="min-w-0 rounded-lg bg-muted/50 p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {proposal.current_value?.trim() ? "Valeur au moment de l’audit" : liveSeoValue?.trim() ? "Valeur SEO actuelle" : "Valeur actuellement utilisée (automatique)"}
                        </p>
                        <p className="whitespace-pre-wrap break-words text-sm leading-6">
                          {currentDisplayValue || proposal.current_value || "Valeur indisponible — fiche supprimée"}
                        </p>
                      </section>
                      <section className="min-w-0 rounded-lg border border-brass/40 bg-brass/5 p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brass">Proposition suggérée</p>
                        <p className="whitespace-pre-wrap break-words text-sm font-medium leading-6">{proposal.proposed_value}</p>
                      </section>
                    </div>

                    {proposal.rationale ? (
                      <div className="rounded-lg border border-border/70 px-4 py-3">
                        <p className="mb-1 text-xs font-semibold text-muted-foreground">Pourquoi cette suggestion ?</p>
                        <p className="text-sm leading-6">{proposal.rationale}</p>
                      </div>
                    ) : null}

                    <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-end">
                      <ActionButton action={rejectSeoProposal.bind(null, proposal.id)} size="lg" variant="ghost" className="w-full sm:w-auto">
                        Rejeter
                      </ActionButton>
                      <ActionButton action={applySeoProposal.bind(null, proposal.id)} size="lg" className="w-full sm:w-auto">
                        <CheckCircle2 /> Valider et appliquer
                      </ActionButton>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
            <CheckCircle2 className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="font-medium">Aucune proposition à valider</p>
            <p className="mt-1 text-sm text-muted-foreground">Lancez un audit pour analyser les fiches actives et générer de nouvelles suggestions.</p>
          </div>
        )}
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
