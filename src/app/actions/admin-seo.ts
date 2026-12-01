"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/errors";
import { auditProductSeo, hashSeoProductSource, type SeoProductInput } from "@/lib/seo/audit";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { generateOpenRouterSeoSuggestions } from "@/lib/seo/openrouter";

const uuid = z.uuid();

export async function runSeoAudit(): Promise<ActionResult<{ runId: string }>> {
  await requireAdmin();
  const db = await createClient();
  const { data: settings, error: settingsError } = await db.from("seo_settings").select("*").eq("id", 1).single();
  if (settingsError || !settings) return fail(settingsError ?? { message: "Paramètres SEO introuvables." });

  const idempotencyKey = `manual:${crypto.randomUUID()}`;
  const { data: run, error: runError } = await db.from("seo_runs").insert({
    trigger_source: "manual",
    status: "running",
    idempotency_key: idempotencyKey,
    started_at: new Date().toISOString(),
  }).select("id").single();
  if (runError || !run) return fail(runError ?? { message: "Impossible de démarrer l'audit SEO." });

  try {
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
    const { data: monthUsage, error: usageError } = await db
      .from("seo_ai_usage")
      .select("cost_eur")
      .gte("created_at", monthStart);
    if (usageError) throw usageError;
    let monthlySpendEur = (monthUsage ?? []).reduce((total, item) => total + Number(item.cost_eur), 0);
    const monthlyBudgetEur = Number(settings.monthly_ai_budget_eur ?? 5);
    let usdToEurRate: number | null = null;
    if (process.env.OPENROUTER_API_KEY) {
      try {
        const fxResponse = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR", {
          signal: AbortSignal.timeout(5000),
          cache: "no-store",
        });
        const fxPayload = await fxResponse.json() as { rates?: { EUR?: number } };
        const rate = Number(fxPayload.rates?.EUR);
        if (fxResponse.ok && Number.isFinite(rate) && rate > 0) usdToEurRate = rate;
      } catch {
        // Fail closed for AI calls when a current currency conversion is unavailable.
      }
    }
    let budgetBlocked = monthlySpendEur >= monthlyBudgetEur;
    const { data: activeCategories, error: categoriesError } = await db.from("categories").select("id").eq("is_active", true);
    if (categoriesError) throw categoriesError;
    const categoryIds = (activeCategories ?? []).map((category) => category.id);
    const { data: products, error: productsError } = await db
      .from("products")
      .select("id, name, slug, short_description, description, seo_title, seo_description, features, updated_at, categories!inner(name, slug), product_images(alt)")
      .eq("is_active", true)
      .in("category_id", categoryIds)
      .order("updated_at", { ascending: true })
      .limit(settings.max_products_per_run);
    if (productsError) throw productsError;

    let findingsCount = 0;
    let proposalsCount = 0;
    let aiFailures = 0;
    for (const product of products ?? []) {
      const normalized: SeoProductInput = {
        ...product,
        categories: Array.isArray(product.categories) ? product.categories[0] ?? null : product.categories,
        product_images: product.product_images ?? [],
      };
      const audit = auditProductSeo(normalized);
      let aiSuggestions: typeof audit.suggestions = [];
      if (process.env.OPENROUTER_API_KEY && usdToEurRate !== null && !budgetBlocked) {
        try {
          const aiResult = await generateOpenRouterSeoSuggestions(normalized, audit, settings.openrouter_model);
          aiSuggestions = aiResult.suggestions;
          if (aiResult.costUsd > 0) {
            const costEur = aiResult.costUsd * usdToEurRate;
            const { error: usageInsertError } = await db.from("seo_ai_usage").insert({
              run_id: run.id,
              product_id: product.id,
              model: settings.openrouter_model,
              cost_usd: aiResult.costUsd,
              cost_eur: costEur,
              usd_to_eur_rate: usdToEurRate,
              input_tokens: aiResult.inputTokens,
              output_tokens: aiResult.outputTokens,
              cost_status: "reported",
            });
            if (usageInsertError) throw new Error("Coût OpenRouter reçu mais impossible à enregistrer ; arrêt de l'audit IA pour éviter une consommation non suivie.");
            monthlySpendEur += costEur;
            budgetBlocked = monthlySpendEur >= monthlyBudgetEur;
          }
        } catch (error) {
          aiFailures += 1;
          const errorMessage = error instanceof Error ? error.message : "Erreur OpenRouter inconnue.";
          if (errorMessage.includes("n'a pas fourni le coût réel")) {
            await db.from("seo_ai_usage").insert({
              run_id: run.id,
              product_id: product.id,
              model: settings.openrouter_model,
              cost_usd: null,
              cost_eur: monthlyBudgetEur,
              usd_to_eur_rate: usdToEurRate,
              cost_status: "unknown_blocking",
            });
            monthlySpendEur = monthlyBudgetEur;
            budgetBlocked = true;
          }
          console.error("[seo/openrouter] Generation failed for product", product.id, error);
        }
      }
      const suggestions = aiSuggestions.length
        ? [...audit.suggestions.filter((item) => !aiSuggestions.some((ai) => ai.fieldName === item.fieldName)), ...aiSuggestions]
        : audit.suggestions;
      const sourceHash = hashSeoProductSource(normalized);
      const { data: savedAudit, error: auditError } = await db.from("seo_page_audits").insert({
        run_id: run.id,
        product_id: product.id,
        url: `${publicEnv.siteUrl}/produits/${product.slug}`,
        page_type: "product",
        score: audit.score,
        source_hash: sourceHash,
        findings: audit.findings,
      }).select("id").single();
      if (auditError || !savedAudit) throw auditError ?? new Error("Échec de sauvegarde de l'audit produit.");

      findingsCount += audit.findings.length;
      if (suggestions.length) {
        const { data: pendingProposals, error: pendingError } = await db
          .from("seo_proposals")
          .select("field_name, source_hash")
          .eq("product_id", product.id)
          .eq("status", "pending");
        if (pendingError) throw pendingError;
        const existing = new Set((pendingProposals ?? []).map((item) => item.field_name + ":" + item.source_hash));
        const freshSuggestions = suggestions.filter((item) => !existing.has(item.fieldName + ":" + sourceHash));
        if (freshSuggestions.length) {
          const { error: proposalError } = await db.from("seo_proposals").insert(freshSuggestions.map((suggestion) => ({
            audit_id: savedAudit.id,
            product_id: product.id,
            field_name: suggestion.fieldName,
            current_value: suggestion.currentValue,
            proposed_value: suggestion.proposedValue,
            rationale: suggestion.rationale,
            target_keyword: suggestion.targetKeyword,
            confidence: suggestion.confidence,
            priority: suggestion.priority,
            source_hash: sourceHash,
          })));
          if (proposalError) throw proposalError;
          proposalsCount += freshSuggestions.length;
        }
      }
    }

    const { error: updateError } = await db.from("seo_runs").update({
      status: "completed",
      finished_at: new Date().toISOString(),
      products_discovered: products?.length ?? 0,
      products_audited: products?.length ?? 0,
      findings_count: findingsCount,
      proposals_count: proposalsCount,
      summary: {
        mode: process.env.OPENROUTER_API_KEY ? "openrouter" : "deterministic",
        model: process.env.OPENROUTER_API_KEY ? settings.openrouter_model : null,
        ai_failures: aiFailures,
        ai_monthly_spend_eur: Number(monthlySpendEur.toFixed(4)),
        ai_monthly_budget_eur: monthlyBudgetEur,
        ai_budget_blocked: budgetBlocked,
        ai_currency_rate_available: usdToEurRate !== null,
        publication: "manual_approval_required",
      },
    }).eq("id", run.id);
    if (updateError) throw updateError;

    await db.from("seo_agent_events").insert({
      run_id: run.id,
      event_type: "audit_completed",
      status: "success",
      message: `Audit terminé : ${products?.length ?? 0} fiche(s), ${findingsCount} constat(s), ${proposalsCount} proposition(s), ${aiFailures} échec(s) IA. Budget IA : ${monthlySpendEur.toFixed(2)} € / ${monthlyBudgetEur.toFixed(2)} € ce mois.`,
    });
    revalidatePath("/admin/seo");
    return { ok: true, data: { runId: run.id }, message: `Audit terminé : ${products?.length ?? 0} fiche(s) analysée(s), ${proposalsCount} proposition(s) à examiner. Budget IA : ${monthlySpendEur.toFixed(2)} € / ${monthlyBudgetEur.toFixed(2)} € ce mois.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inattendue pendant l'audit SEO.";
    await db.from("seo_runs").update({ status: "failed", finished_at: new Date().toISOString(), error_message: message }).eq("id", run.id);
    await db.from("seo_agent_events").insert({ run_id: run.id, event_type: "audit_failed", status: "error", message: message.slice(0, 2000) });
    return { ok: false, error: "L'audit SEO a échoué. Consultez l'historique pour plus de détails." };
  }
}

export async function applySeoProposal(proposalId: string): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!uuid.safeParse(proposalId).success) return { ok: false, error: "Proposition SEO invalide." };
  const db = await createClient();
  const { data: proposal, error: proposalError } = await db.from("seo_proposals").select("*").eq("id", proposalId).maybeSingle();
  if (proposalError) return fail(proposalError);
  if (!proposal || proposal.status !== "pending") return { ok: false, error: "Cette proposition n'est plus en attente de validation." };

  const { data: product, error: productError } = await db
    .from("products")
    .select("id, name, slug, short_description, description, features, seo_title, seo_description, updated_at, categories(name, slug)")
    .eq("id", proposal.product_id)
    .maybeSingle();
  if (productError) return fail(productError);
  if (!product) return { ok: false, error: "La fiche concernée n'existe plus." };

  const normalized: SeoProductInput = {
    ...product,
    categories: Array.isArray(product.categories) ? product.categories[0] ?? null : product.categories,
    product_images: [],
  };
  const currentValue = proposal.field_name === "seo_title" ? product.seo_title : product.seo_description;
  const sourceIsCurrent = hashSeoProductSource(normalized) === proposal.source_hash && currentValue === proposal.current_value;
  if (!sourceIsCurrent) {
    await db.from("seo_proposals").update({ status: "superseded", decided_by: user.id, decided_at: new Date().toISOString() }).eq("id", proposal.id);
    revalidatePath("/admin/seo");
    return { ok: false, error: "La fiche a changé depuis l'analyse. La proposition a été invalidée ; relancez un audit." };
  }

  const update = proposal.field_name === "seo_title"
    ? await db.from("products").update({ seo_title: proposal.proposed_value }).eq("id", product.id).eq("updated_at", product.updated_at).select("id").maybeSingle()
    : await db.from("products").update({ seo_description: proposal.proposed_value }).eq("id", product.id).eq("updated_at", product.updated_at).select("id").maybeSingle();
  if (update.error) return fail(update.error);
  if (!update.data) {
    await db.from("seo_proposals").update({ status: "superseded", decided_by: user.id, decided_at: new Date().toISOString() }).eq("id", proposal.id);
    return { ok: false, error: "La fiche a été modifiée simultanément. Relancez un audit avant validation." };
  }

  const { error: appliedError } = await db.from("seo_proposals").update({
    status: "applied",
    previous_value: currentValue,
    decided_by: user.id,
    decided_at: new Date().toISOString(),
    applied_at: new Date().toISOString(),
  }).eq("id", proposal.id).eq("status", "pending");
  if (appliedError) return fail(appliedError);

  revalidatePath(`/produits/${product.slug}`);
  revalidatePath("/admin/seo");
  return { ok: true, data: undefined, message: "Métadonnée SEO appliquée après validation." };
}

export async function rejectSeoProposal(proposalId: string): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!uuid.safeParse(proposalId).success) return { ok: false, error: "Proposition SEO invalide." };
  const db = await createClient();
  const { data, error } = await db.from("seo_proposals")
    .update({ status: "rejected", decided_by: user.id, decided_at: new Date().toISOString() })
    .eq("id", proposalId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error) return fail(error);
  if (!data) return { ok: false, error: "Proposition déjà traitée." };
  revalidatePath("/admin/seo");
  return { ok: true, data: undefined, message: "Proposition rejetée." };
}