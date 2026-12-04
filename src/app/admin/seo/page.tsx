import Link from "next/link";
import { AlertTriangle, Bot, CheckCheck, CheckCircle2, ChevronDown, Clock3, ExternalLink, Gauge, Globe, History, Info, ListChecks, Pencil, RotateCcw, Settings2, Sparkles, Wallet } from "lucide-react";
import { SeoTabs } from "@/components/admin/seo-tabs";
import { SeoPromptForm } from "@/components/admin/seo-prompt-form";
import { SEO_DEFAULT_PROMPT, SEO_PROMPT_GUARDRAILS, SEO_PROMPT_MAX_LENGTH } from "@/lib/seo/openrouter";
import { applyAllSeoProposalsForProduct, applySeoProposal, rejectSeoProposal, resetSeoData } from "@/app/actions/admin-seo";
import { ActionButton } from "@/components/admin/action-button";
import { Button } from "@/components/ui/button";
import { SeoAuditLauncher } from "@/components/admin/seo-audit-launcher";
import { SearchConsolePanel } from "@/components/admin/seo-search-console";
import { getWebVitalsSummary } from "@/lib/seo/web-vitals";
import { WEB_VITAL_LABELS, WEB_VITAL_TARGETS } from "@/lib/seo/web-vitals-core";
import { AdminHeader, DataTable, Panel } from "@/components/admin/ui";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { isLongTail, parseKeywordSet, plainText, SEO_LIMITS, type SeoFinding } from "@/lib/seo/audit";
import { createClient } from "@/lib/supabase/server";
import { getOpenRouterModels } from "@/lib/openrouter-models";

export const metadata = { title: "SEO intelligent" };

const priorityStyle: Record<string, { label: string; className: string }> = {
  critical: { label: "critique", className: "border-red-200 bg-red-50 text-red-700" },
  high: { label: "haute", className: "border-amber-200 bg-amber-50 text-amber-800" },
  normal: { label: "normale", className: "border-border bg-muted/50 text-foreground" },
  low: { label: "basse", className: "border-border text-muted-foreground" },
};

const runStatus: Record<string, { label: string; className: string }> = {
  completed: { label: "Terminé", className: "bg-emerald-50 text-emerald-700" },
  failed: { label: "Échec", className: "bg-red-50 text-red-700" },
  running: { label: "En cours", className: "bg-brass/10 text-brass" },
  queued: { label: "En attente", className: "bg-muted text-muted-foreground" },
};

function scoreTone(score: number) {
  return score >= 80 ? "text-emerald-700 bg-emerald-50 border-emerald-200" : score >= 50 ? "text-amber-800 bg-amber-50 border-amber-200" : "text-red-700 bg-red-50 border-red-200";
}

function ScoreBadge({ score }: { score: number }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums", scoreTone(score))}>
      {score}/100
    </span>
  );
}

/** Character count with a text verdict so the status never relies on colour alone. */
function LengthMeter({ value, min, max }: { value: string; min: number; max: number }) {
  const length = value.length;
  const verdict = length > max ? { label: "trop long", className: "text-red-700" } : length < min ? { label: "court", className: "text-amber-800" } : { label: "longueur idéale", className: "text-emerald-700" };
  return (
    <span className={cn("text-[11px] font-medium tabular-nums", verdict.className)}>
      {length}/{max} car. · {verdict.label}
    </span>
  );
}

/** Keyword set as chips: focus keyword first, long-tail ones labelled. */
function KeywordChips({ value, muted = false }: { value: string | null; muted?: boolean }) {
  const set = parseKeywordSet(value);
  if (!set) return <p className="text-sm text-muted-foreground">—</p>;
  return (
    <div className="space-y-2">
      {set.focus ? (
        <p className="text-sm"><span className="text-muted-foreground text-xs">Principal : </span><span className={cn("font-semibold", muted && "text-muted-foreground")}>{set.focus}</span></p>
      ) : null}
      {set.keywords.length ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Mots-clés secondaires et longue traîne">
          {set.keywords.map((keyword) => (
            <li key={keyword} className={cn("rounded-full border px-2.5 py-0.5 text-xs", muted ? "text-muted-foreground" : "bg-white")}>
              {keyword}
              {isLongTail(keyword) ? <span className="ml-1 text-[10px] font-semibold uppercase text-emerald-700">longue traîne</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Approximation of a Google result, rendered server-side. */
function SerpPreview({ title, description, path }: { title: string; description: string; path: string }) {
  const host = publicEnv.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <div className="rounded-lg border bg-white p-4 font-[Arial,sans-serif]">
      <p className="truncate text-xs text-[#202124]">{host} › {path.split("/").filter(Boolean).join(" › ")}</p>
      <p className="mt-1 truncate text-lg leading-snug text-[#1a0dab]">{title}</p>
      <p className="mt-1 line-clamp-2 text-sm leading-5 text-[#4d5156]">{description}</p>
    </div>
  );
}


const pageTypeLabel: Record<string, string> = { category: "Catégorie", page: "Page", post: "Article" };

/** Findings with an icon and a text label, so severity never relies on colour alone. */
function FindingList({ findings }: { findings: SeoFinding[] }) {
  return (
    <ul className="min-w-0 flex-1 space-y-1">
      {findings.map((finding) => (
        <li key={finding.code} className="flex gap-1.5 text-xs leading-5">
          {finding.severity === "info"
            ? <Info className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-label="Conseil" />
            : <AlertTriangle className={cn("mt-0.5 size-3.5 shrink-0", finding.severity === "critical" ? "text-red-700" : "text-amber-700")} aria-label={finding.severity === "critical" ? "Critique" : "À corriger"} />}
          <span>{finding.message}</span>
        </li>
      ))}
    </ul>
  );
}

type ProductRow = { id: string; name: string; slug: string; seo_title: string | null; seo_description: string | null; short_description: string | null; description: string | null };

/** What Google shows today for a field: custom SEO value, else the public page fallback. */
function liveValue(product: ProductRow | undefined, isTitle: boolean): string | null {
  if (!product) return null;
  if (isTitle) return product.seo_title?.trim() || `Location ${product.name}`;
  return product.seo_description?.trim() || plainText(product.short_description) || plainText(product.description) || `Location ${product.name}.`;
}

export default async function AdminSeoPage() {
  const db = await createClient();
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
  const [catalog, { data: settings }, { data: runs }, { data: proposals }, { count: pendingCount }, { count: productCount }, { data: monthUsage }, webVitals] = await Promise.all([
    getOpenRouterModels(),
    db.from("seo_settings").select("*").eq("id", 1).maybeSingle(),
    db.from("seo_runs").select("id, status, trigger_source, created_at, started_at, finished_at, products_audited, findings_count, proposals_count, error_message").order("created_at", { ascending: false }).limit(10),
    db.from("seo_proposals").select("id, product_id, field_name, current_value, proposed_value, rationale, target_keyword, priority, confidence, created_at").eq("status", "pending").order("created_at", { ascending: false }).limit(50),
    db.from("seo_proposals").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_active", true),
    db.from("seo_ai_usage").select("cost_eur, cost_status").gte("created_at", monthStart),
    getWebVitalsSummary(),
  ]);
  const monthlySpendEur = (monthUsage ?? []).filter((item) => item.cost_status === "reported").reduce((total, item) => total + Number(item.cost_eur), 0);
  const monthlyBudgetEur = Number(settings?.monthly_ai_budget_eur ?? 5);
  const budgetPercent = monthlyBudgetEur > 0 ? Math.min(100, Math.round((monthlySpendEur / monthlyBudgetEur) * 100)) : 100;
  const hasUnknownBlockingUsage = (monthUsage ?? []).some((item) => item.cost_status === "unknown_blocking");
  const aiActive = Boolean(process.env.OPENROUTER_API_KEY);
  const model = settings?.openrouter_model ?? "openai/gpt-4.1-mini";
  const freeModel = catalog.freeIds.has(model);

  const lastCompletedRun = runs?.find((run) => run.status === "completed");
  const { data: pageAudits } = lastCompletedRun
    ? await db.from("seo_page_audits").select("product_id, category_id, page_id, page_type, url, observed_h1, score, findings").eq("run_id", lastCompletedRun.id).order("score", { ascending: true })
    : { data: [] };
  // Product scores stay separate: category and CMS audits have their own panel.
  const audits = (pageAudits ?? []).filter((audit) => audit.page_type === "product");
  const otherAudits = (pageAudits ?? []).filter((audit) => audit.page_type !== "product");
  const otherToImprove = otherAudits.filter((audit) => audit.score < 100);
  const averageScore = audits.length ? Math.round(audits.reduce((total, audit) => total + audit.score, 0) / audits.length) : null;
  const toImprove = audits.filter((audit) => audit.score < 100);
  const shownToImprove = toImprove.slice(0, 12);
  const auditByProduct = new Map(audits.map((audit) => [audit.product_id, audit]));

  const productIds = [...new Set([
    ...(proposals ?? []).map((proposal) => proposal.product_id),
    ...shownToImprove.flatMap((audit) => audit.product_id ? [audit.product_id] : []),
  ])];
  const { data: products } = productIds.length
    ? await db.from("products").select("id, name, slug, seo_title, seo_description, short_description, description").in("id", productIds)
    : { data: [] as ProductRow[] };
  const productById = new Map((products ?? []).map((product) => [product.id, product]));

  const proposalsByProduct = new Map<string, NonNullable<typeof proposals>>();
  for (const proposal of proposals ?? []) {
    const productProposals = proposalsByProduct.get(proposal.product_id) ?? [];
    productProposals.push(proposal);
    proposalsByProduct.set(proposal.product_id, productProposals);
  }

  return (
    <>
      <AdminHeader
        title="SEO intelligent"
        description="Audits des fiches, catégories et pages, données Search Console et propositions à valider."
        actions={<><Button asChild variant="outline" size="lg"><Link href="/admin/ia"><Settings2 className="size-4" /> Modèle IA</Link></Button><SeoAuditLauncher placement="header" /></>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel>
          <div className="flex items-start gap-3">
            <Gauge className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0">
              <p className="text-muted-foreground text-xs">Score SEO moyen</p>
              <p className={cn("text-2xl font-semibold tabular-nums", averageScore === null ? "" : averageScore >= 80 ? "text-emerald-700" : averageScore >= 50 ? "text-amber-800" : "text-red-700")}>
                {averageScore === null ? "—" : `${averageScore}/100`}
              </p>
              <p className="text-muted-foreground text-xs">{lastCompletedRun ? `${audits.length} fiche(s) · audit du ${new Date(lastCompletedRun.created_at).toLocaleDateString("fr-FR")}` : "Aucun audit terminé"}</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-start gap-3">
            <AlertTriangle className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="text-muted-foreground text-xs">Fiches à améliorer</p>
              <p className="text-2xl font-semibold tabular-nums">{lastCompletedRun ? toImprove.length : "—"}</p>
              <p className="text-muted-foreground text-xs">sur {productCount ?? 0} fiche(s) active(s)</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-start gap-3">
            <Clock3 className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="text-muted-foreground text-xs">Propositions à valider</p>
              <p className="text-2xl font-semibold tabular-nums">{pendingCount ?? 0}</p>
              <p className="text-muted-foreground text-xs">Rien n’est publié sans votre accord</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-start gap-3">
            <Wallet className="text-brass mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground text-xs">Budget IA du mois</p>
              <p className="text-2xl font-semibold tabular-nums">{monthlySpendEur.toFixed(2)} €<span className="text-muted-foreground text-sm font-normal"> / {monthlyBudgetEur.toFixed(2)} €</span></p>
              <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full" role="progressbar" aria-label="Budget IA consommé" aria-valuemin={0} aria-valuemax={100} aria-valuenow={budgetPercent}>
                <div className={cn("h-full rounded-full", budgetPercent >= 90 ? "bg-destructive" : "bg-brass")} style={{ width: `${budgetPercent}%` }} />
              </div>
              {freeModel ? <p className="mt-1.5 text-xs font-medium text-emerald-700">Modèle gratuit : aucun coût décompté</p> : null}
            </div>
          </div>
        </Panel>
      </div>

      {/* <div className="mt-4 flex items-start gap-3 rounded-lg border border-brass/30 bg-brass/5 px-4 py-3 text-sm">
        <Sparkles className="text-brass mt-0.5 size-4 shrink-0" aria-hidden />
        <div className="space-y-1">
          <p className="font-medium">
            {aiActive ? <>Génération IA active · <span className="font-mono text-xs">{model}</span>{freeModel ? <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Gratuit</span> : null}</> : "Mode déterministe : ajoutez la clé OPENROUTER_API_KEY côté serveur pour activer l’IA."}
          </p>
          <p className="text-muted-foreground">
            Jusqu’à {settings?.max_products_per_run ?? 25} fiches par audit, exécuté en arrière-plan. Les suggestions reposent uniquement sur les données du catalogue (titre ≤ {SEO_LIMITS.titleMax} car., description ≤ {SEO_LIMITS.descriptionMax} car.).{" "}
            {freeModel ? "Avec un modèle gratuit, le budget n’est ni consommé ni bloquant ; en cas de limite de débit OpenRouter, l’audit continue sans IA." : "Si le budget est atteint, l’audit continue sans IA."}
          </p>
          {hasUnknownBlockingUsage && !freeModel ? <p className="text-amber-800">Une requête IA n’a pas fourni son coût : le budget est bloqué par précaution jusqu’au mois prochain.</p> : null}
        </div>
      </div> */}

      <SeoTabs tabs={[
        { id: "propositions", label: "Propositions", icon: <Sparkles />, count: pendingCount ?? 0, alert: Boolean(pendingCount), content: (
      <Panel
        title="Propositions en attente"
        actions={proposals?.length ? <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-brass/10 px-3 py-1 text-xs font-semibold text-brass">{proposals.length} à examiner</span><SeoAuditLauncher placement="proposals" /></div> : null}
      >
        {proposals?.length ? (
          <div className="space-y-3">
            <p className="mb-4 text-sm text-muted-foreground">Ouvrez une fiche pour comparer la valeur actuelle et la suggestion. L’aperçu montre le résultat Google une fois les suggestions validées.</p>
            {Array.from(proposalsByProduct.entries()).map(([productId, productProposals], productIndex) => {
              const product = productById.get(productId);
              const audit = auditByProduct.get(productId);
              const titleProposals = productProposals.filter((proposal) => proposal.field_name === "seo_title");
              const descriptionProposals = productProposals.filter((proposal) => proposal.field_name === "seo_description");
              const path = product ? `/produits/${product.slug}` : "/produits";

              const keywordProposals = productProposals.filter((proposal) => proposal.field_name === "seo_keywords");

              const renderProposal = (proposal: (typeof productProposals)[number], isTitle: boolean) => {
                const isKeywords = proposal.field_name === "seo_keywords";
                const current = isKeywords ? proposal.current_value : proposal.current_value?.trim() || liveValue(product, isTitle);
                const limits = isTitle ? { min: SEO_LIMITS.titleMin, max: SEO_LIMITS.titleMax } : { min: SEO_LIMITS.descriptionMin, max: SEO_LIMITS.descriptionMax };
                const priority = priorityStyle[proposal.priority] ?? { label: proposal.priority, className: "border-border" };
                return (
                  <div key={proposal.id} className="space-y-3 rounded-lg border border-border/70 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium", priority.className)}>Priorité {priority.label}</span>
                      <span className="rounded-full border px-2.5 py-0.5 text-[11px] text-muted-foreground tabular-nums">Confiance {Math.round(Number(proposal.confidence) * 100)} %</span>
                      {proposal.target_keyword ? <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] text-muted-foreground">Mot-clé : « {proposal.target_keyword} »</span> : null}
                    </div>
                    <section className="rounded-md bg-muted/50 p-3">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {proposal.current_value?.trim() ? "Valeur actuelle" : isKeywords ? "Aucun mot-clé défini" : "Valeur automatique utilisée"}
                        </p>
                        {current && !isKeywords ? <LengthMeter value={current} {...limits} /> : null}
                      </div>
                      {isKeywords
                        ? <KeywordChips value={current} muted />
                        : <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">{current || "Valeur indisponible — fiche supprimée"}</p>}
                    </section>
                    <section className="rounded-md border border-brass/40 bg-brass/5 p-3">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-brass">Suggestion</p>
                        {isKeywords ? null : <LengthMeter value={proposal.proposed_value} {...limits} />}
                      </div>
                      {isKeywords
                        ? <KeywordChips value={proposal.proposed_value} />
                        : <p className="whitespace-pre-wrap break-words text-sm font-medium leading-6">{proposal.proposed_value}</p>}
                    </section>
                    {proposal.rationale ? (
                      <p className="flex gap-1.5 text-xs leading-5 text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />{proposal.rationale}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                      <span className="text-[11px] text-muted-foreground">Proposée le {new Date(proposal.created_at).toLocaleDateString("fr-FR")}</span>
                      <div className="flex gap-2">
                        <ActionButton action={rejectSeoProposal.bind(null, proposal.id)} size="sm" variant="ghost">Rejeter</ActionButton>
                        <ActionButton action={applySeoProposal.bind(null, proposal.id)} size="sm"><CheckCircle2 /> Valider</ActionButton>
                      </div>
                    </div>
                  </div>
                );
              };

              const kinds = [
                titleProposals.length ? "Titre" : null,
                descriptionProposals.length ? "Description" : null,
                keywordProposals.length ? "Mots-clés" : null,
              ].filter(Boolean);

              return (
                // Collapsed by default past the first one: 10+ open cards made the page ~11 000 px tall.
                <details key={productId} open={productIndex === 0} className="group/card rounded-xl border border-border bg-white/60 open:bg-transparent open:shadow-[0_4px_18px_rgba(27,24,18,0.04)]">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-4 py-3.5 transition-colors hover:bg-[#faf8f3] sm:px-5 [&::-webkit-details-marker]:hidden">
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open/card:rotate-180 motion-reduce:transition-none" aria-hidden />
                    <h3 className="min-w-0 flex-1 truncate font-semibold">{product?.name ?? "Fiche supprimée"}</h3>
                    {audit ? <ScoreBadge score={audit.score} /> : null}
                    <span className="rounded-full bg-brass/10 px-2.5 py-0.5 text-xs font-medium text-brass-deep tabular-nums">
                      {productProposals.length} suggestion{productProposals.length > 1 ? "s" : ""}
                      <span className="text-muted-foreground font-normal"> · {kinds.join(", ")}</span>
                    </span>
                  </summary>
                  <div className="space-y-4 border-t border-border/70 px-4 pt-4 pb-5 sm:px-5">
                    {product ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-4 text-xs">
                          <Link className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 hover:underline" href={path} target="_blank" rel="noreferrer"><ExternalLink className="size-3.5" aria-hidden /> Voir la fiche</Link>
                          <Link className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 hover:underline" href={`/admin/produits/${product.id}`}><Pencil className="size-3.5" aria-hidden /> Modifier la fiche</Link>
                        </div>
                        {kinds.length > 1 ? (
                          <ActionButton
                            action={applyAllSeoProposalsForProduct.bind(null, productId)}
                            size="sm"
                            confirm={{
                              title: `Tout valider pour « ${product.name} » ?`,
                              description: `${kinds.join(", ")} seront appliqués sur la fiche en ligne (la suggestion la plus récente par champ). Vous pourrez toujours les modifier depuis la fiche produit.`,
                              label: "Tout valider",
                            }}
                          >
                            <CheckCheck /> Tout valider ({kinds.length})
                          </ActionButton>
                        ) : null}
                      </div>
                    ) : null}
                    {product ? (
                      <div>
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Aperçu Google après validation</p>
                        <SerpPreview
                          path={path}
                          title={titleProposals[0]?.proposed_value ?? liveValue(product, true) ?? ""}
                          description={descriptionProposals[0]?.proposed_value ?? liveValue(product, false) ?? ""}
                        />
                      </div>
                    ) : null}
                    <div className="grid gap-4 md:grid-cols-2">
                      <section className="min-w-0 space-y-3">
                        <h4 className="text-sm font-semibold">Titre SEO</h4>
                        {titleProposals.length ? titleProposals.map((proposal) => renderProposal(proposal, true)) : <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Le titre actuel est conservé.</p>}
                      </section>
                      <section className="min-w-0 space-y-3">
                        <h4 className="text-sm font-semibold">Meta description</h4>
                        {descriptionProposals.length ? descriptionProposals.map((proposal) => renderProposal(proposal, false)) : <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">La description actuelle est conservée.</p>}
                      </section>
                    </div>
                    {keywordProposals.length ? (
                      <section className="min-w-0 space-y-3">
                        <h4 className="text-sm font-semibold">Mots-clés et longue traîne</h4>
                        {keywordProposals.map((proposal) => renderProposal(proposal, false))}
                      </section>
                    ) : null}
                  </div>
                </details>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
            <CheckCircle2 className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden />
            <p className="font-medium">Aucune proposition à valider</p>
            <p className="mt-1 text-sm text-muted-foreground">Lancez un audit pour analyser les fiches actives et générer de nouvelles suggestions.</p>
          </div>
        )}
      </Panel>
        ) },
        { id: "audit", label: "Audit des pages", icon: <ListChecks />, count: lastCompletedRun ? toImprove.length + otherToImprove.length : null, content: (<>
      {!lastCompletedRun ? (
        <Panel>
          <div className="px-6 py-10 text-center">
            <ListChecks className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden />
            <p className="font-medium">Aucun audit terminé</p>
            <p className="mt-1 text-sm text-muted-foreground">Lancez un audit pour noter les fiches, catégories et pages publiées.</p>
          </div>
        </Panel>
      ) : !shownToImprove.length && !otherToImprove.length ? (
        <Panel>
          <div className="px-6 py-10 text-center">
            <CheckCircle2 className="mx-auto mb-3 size-8 text-emerald-700" aria-hidden />
            <p className="font-medium">Tout est au vert</p>
            <p className="mt-1 text-sm text-muted-foreground">Le dernier audit n’a relevé aucun problème.</p>
          </div>
        </Panel>
      ) : null}

      {shownToImprove.length ? (
        <Panel title="Fiches à améliorer" actions={<span className="text-muted-foreground text-xs">Dernier audit terminé · scores les plus faibles d’abord</span>}>
          <ul className="divide-y">
            {shownToImprove.map((audit, index) => {
              const product = audit.product_id ? productById.get(audit.product_id) : undefined;
              const findings = (Array.isArray(audit.findings) ? audit.findings : []) as SeoFinding[];
              return (
                <li key={audit.product_id ?? index} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4">
                  <div className="flex w-full min-w-0 shrink-0 items-center gap-2 sm:w-64">
                    <ScoreBadge score={audit.score} />
                    {product ? <Link href={`/admin/produits/${product.id}`} className="truncate text-sm font-medium hover:underline">{product.name}</Link> : <span className="text-muted-foreground text-sm">Fiche supprimée</span>}
                  </div>
                  <FindingList findings={findings} />
                </li>
              );
            })}
          </ul>
          {toImprove.length > shownToImprove.length ? <p className="text-muted-foreground mt-3 text-xs">+ {toImprove.length - shownToImprove.length} autre(s) fiche(s) à améliorer.</p> : null}
        </Panel>
      ) : null}

      {otherAudits.length ? (
        <Panel
          title="Catégories, pages et articles"
          actions={<span className="text-muted-foreground text-xs">{otherToImprove.length} à améliorer sur {otherAudits.length} · constats sans IA, à corriger dans l’éditeur</span>}
        >
          {otherToImprove.length ? (
            <ul className="divide-y">
              {otherToImprove.map((audit) => {
                const findings = (Array.isArray(audit.findings) ? audit.findings : []) as SeoFinding[];
                const editHref = audit.page_type === "category" ? "/admin/categories" : audit.page_id ? `/admin/pages/${audit.page_id}` : null;
                return (
                  <li key={audit.url} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4">
                    <div className="flex w-full min-w-0 shrink-0 flex-wrap items-center gap-2 sm:w-64">
                      <ScoreBadge score={audit.score} />
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{pageTypeLabel[audit.page_type] ?? audit.page_type}</span>
                      {editHref ? <Link href={editHref} className="truncate text-sm font-medium hover:underline">{audit.observed_h1 || audit.url}</Link> : <span className="truncate text-sm">{audit.observed_h1 || audit.url}</span>}
                    </div>
                    <FindingList findings={findings} />
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Aucun problème détecté sur les catégories et les pages publiées.</p>}
        </Panel>
      ) : null}
        </>) },
        { id: "performance", label: "Performance", icon: <Gauge />, count: webVitals.sampleCount, content: (
      <Panel title="Core Web Vitals — mesures terrain">
        <p className="mb-4 text-xs text-muted-foreground">
          Mesures réelles des visiteurs sur les pages publiques, sur les 28 derniers jours (jusqu’aux 5 000 événements les plus récents). Les valeurs affichées sont les 75e percentiles (p75), calculés sur les échantillons collectés ; elles ne remplacent pas le rapport CrUX de Google.
        </p>
        {!webVitals.available ? (
          <div className="rounded-lg border border-dashed p-4 text-sm">
            <p className="font-medium">Collecte non disponible.</p>
            <p className="mt-1 text-muted-foreground">Appliquez la migration <code>20261203000052_seo_web_vitals.sql</code>, puis redéployez. La collecte démarre automatiquement sur les pages publiques.</p>
          </div>
        ) : webVitals.sampleCount === 0 ? (
          <div className="rounded-lg border border-dashed p-4 text-sm">
            <p className="font-medium">En attente des premières mesures.</p>
            <p className="mt-1 text-muted-foreground">Le tableau se remplit à mesure que des visiteurs consultent les pages publiques après déploiement. Aucun score n’est estimé artificiellement.</p>
          </div>
        ) : (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {webVitals.metrics.map((metric) => (
                <div key={metric.name} className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">{WEB_VITAL_LABELS[metric.name]} · cible {WEB_VITAL_TARGETS[metric.name]}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {metric.mobileP75 === null ? "—" : metric.name === "CLS" ? metric.mobileP75.toFixed(3) : `${Math.round(metric.mobileP75).toLocaleString("fr-FR")} ms`}
                  </p>
                  <p className="text-xs text-muted-foreground">Mobile : {metric.mobileSamples} mesure(s) · tous appareils : {metric.samples} · {metric.rating ? (metric.rating === "good" ? "Bon" : metric.rating === "poor" ? "Mauvais" : "À améliorer") : "—"}</p>
                  <p className="text-[11px] text-muted-foreground">Tous appareils p75 : {metric.p75 === null ? "—" : metric.name === "CLS" ? metric.p75.toFixed(3) : `${Math.round(metric.p75).toLocaleString("fr-FR")} ms`}</p>
                </div>
              ))}
            </div>
            <p className="mb-3 text-xs text-muted-foreground">{webVitals.sampleCount} événements de mesure reçus. Seules les pages publiques sont suivies ; aucune adresse IP, query string ou donnée de formulaire n’est enregistrée.</p>
            {webVitals.pages.length ? (
              <DataTable head={["Page publique", "Échantillons LCP mobile", "LCP p75 mobile"]}>
                {webVitals.pages.map((page) => (
                  <tr key={page.pathname}>
                    <td className="max-w-[22rem] truncate" title={page.pathname}>{page.pathname}</td>
                    <td className="tabular-nums">{page.mobileSamples}</td>
                    <td className="tabular-nums">{page.mobileLcpP75 === null ? "—" : `${Math.round(page.mobileLcpP75).toLocaleString("fr-FR")} ms`}</td>
                  </tr>
                ))}
              </DataTable>
            ) : <p className="text-xs text-muted-foreground">Pas encore assez de mesures LCP pour classer les pages.</p>}
          </>
        )}
      </Panel>
        ) },
        { id: "visibilite", label: "Visibilité", icon: <Globe />, content: (<>
      <SearchConsolePanel />

      <Panel title="Visibilité auprès des assistants IA">
        <div className="space-y-2 text-sm">
          <p>Le guide public <code>/llms.txt</code> aide les moteurs de réponse et assistants IA à découvrir les pages, catégories et fiches publiées. Il est généré depuis les données publiques du catalogue, sans exposer les brouillons ni les données clients.</p>
          <p>Le document rappelle le fonctionnement réel d’ESIL-LOCATION : demande de devis, sans paiement en ligne ni réservation ferme automatique. Il est mis en cache et se régénère à partir des contenus publiés.</p>
          <Link href="/llms.txt" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brass-deep hover:underline">
            <ExternalLink className="size-3.5" aria-hidden /> Consulter le guide IA public
          </Link>
        </div>
      </Panel>
        </>) },
        { id: "prompt", label: "Prompt IA", icon: <Bot />, content: (
      <SeoPromptForm saved={settings?.ai_prompt ?? null} defaultPrompt={SEO_DEFAULT_PROMPT} guardrails={SEO_PROMPT_GUARDRAILS} maxLength={SEO_PROMPT_MAX_LENGTH} />
        ) },
        { id: "historique", label: "Historique", icon: <History />, count: runs?.length ?? 0, content: (
      <Panel
        title="Historique des audits"
        actions={runs?.length ? (
          <ActionButton
            action={resetSeoData}
            size="sm"
            variant="outline"
            className="text-destructive hover:text-destructive"
            confirm={{
              title: "Réinitialiser le SEO ?",
              description: "L’historique des audits, les scores, les constats et toutes les propositions en attente seront définitivement supprimés. Les titres et descriptions SEO déjà appliqués sur les fiches sont conservés, ainsi que le budget IA consommé ce mois-ci.",
              label: "Réinitialiser",
            }}
          >
            <RotateCcw /> Réinitialiser le SEO
          </ActionButton>
        ) : null}
      >
        <DataTable head={["Date", "Déclenchement", "État", "Durée", "Fiches", "Constats", "Propositions"]} empty={runs?.length ? undefined : "Aucun audit effectué."}>
          {(runs ?? []).map((run) => {
            const status = runStatus[run.status] ?? runStatus.queued;
            const seconds = run.started_at && run.finished_at ? Math.max(0, Math.round((new Date(run.finished_at).getTime() - new Date(run.started_at).getTime()) / 1000)) : null;
            return (
              <tr key={run.id}>
                <td className="whitespace-nowrap">{new Date(run.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="text-muted-foreground">{run.trigger_source === "cron" ? "Planifié" : "Manuel"}</td>
                <td>
                  <span className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>
                  {run.status === "failed" && run.error_message ? <p className="mt-1 max-w-xs text-xs text-red-700">{run.error_message}</p> : null}
                </td>
                <td className="text-muted-foreground whitespace-nowrap tabular-nums">{seconds === null ? "—" : seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`}</td>
                <td className="tabular-nums">{run.products_audited}</td>
                <td className="tabular-nums">{run.findings_count}</td>
                <td className="tabular-nums">{run.proposals_count}</td>
              </tr>
            );
          })}
        </DataTable>
      </Panel>
        ) },
      ]} />
    </>
  );
}
