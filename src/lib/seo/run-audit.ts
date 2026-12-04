import "server-only";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { fail, type ActionResult } from "@/lib/errors";
import { createHash } from "node:crypto";
import { categoryTree } from "@/lib/categories";
import { HOME_SLUG, readContent } from "@/lib/cms/schema";
import { auditProductSeo, hashSeoProductSource, normalizeForMatch, plainText, type SeoProductInput } from "@/lib/seo/audit";
import { auditCategorySeo, auditCmsSeo, cmsOutline, findNearDuplicates } from "@/lib/seo/page-audit";
import { publicEnv } from "@/lib/env";
import { estimateOpenRouterRequestMaxCostUsd, generateOpenRouterSeoSuggestions } from "@/lib/seo/openrouter";
import { createAdminClient } from "@/lib/supabase/admin";

export async function executeSeoAudit(
  db: SupabaseClient<Database>,
  triggerSource: "manual" | "cron",
  existingRunId?: string,
): Promise<ActionResult<{ runId: string }>> {
  const { data: settings, error: settingsError } = await db.from("seo_settings").select("*").eq("id", 1).single();
  if (settingsError || !settings) return fail(settingsError ?? { message: "Paramètres SEO introuvables." });

  const idempotencyKey = `${triggerSource}:${triggerSource === "cron" ? new Date().toISOString().slice(0, 10) : crypto.randomUUID()}`;
  const startedAt = new Date().toISOString();
  let insertedRun: { id: string } | null = null;
  let runError: { code?: string; message?: string } | null = null;

  if (existingRunId) {
    const { data, error } = await db.from("seo_runs")
      .update({ status: "running", started_at: startedAt, finished_at: null, error_message: null, summary: {} })
      .eq("id", existingRunId)
      .eq("status", "queued")
      .select("id")
      .maybeSingle();
    insertedRun = data;
    runError = error;
    if (!error && !data) return fail({ message: "Cette tâche SEO n'est plus en attente d'exécution." });
  } else {
    const result = await db.from("seo_runs").insert({
      trigger_source: triggerSource,
      status: "running",
      idempotency_key: idempotencyKey,
      started_at: startedAt,
    }).select("id").single();
    insertedRun = result.data;
    runError = result.error;
  }

  let runId = insertedRun?.id;
  if (runError?.code === "23505" && triggerSource === "cron") {
    const { data: existingRun, error: existingError } = await db.from("seo_runs")
      .select("id, status, started_at")
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existingError || !existingRun) return fail(existingError ?? runError);

    if (existingRun.status === "completed") {
      return { ok: true, data: { runId: existingRun.id }, message: "L'audit SEO quotidien a déjà été effectué." };
    }
    const isRecentRun = existingRun.status === "running" && existingRun.started_at &&
      Date.now() - new Date(existingRun.started_at).getTime() < 2 * 60 * 1000;
    if (isRecentRun) {
      return { ok: true, data: { runId: existingRun.id }, message: "L'audit SEO quotidien est déjà en cours." };
    }

    const { data: restartedRun, error: restartError } = await db.from("seo_runs")
      .update({ status: "running", started_at: startedAt, finished_at: null, error_message: null, summary: {} })
      .eq("id", existingRun.id)
      .eq("status", existingRun.status)
      .select("id")
      .maybeSingle();
    if (restartError) return fail(restartError);
    runId = restartedRun?.id;
    if (!runId) {
      return { ok: true, data: { runId: existingRun.id }, message: "L'audit SEO quotidien est déjà en cours." };
    }
  } else if (runError || !insertedRun) {
    return fail(runError ?? { message: "Impossible de démarrer l'audit SEO." });
  }

  if (!runId) return fail({ message: "Identifiant d'exécution SEO manquant." });

  // An admin stop flips the run out of "running"; every progress write is guarded on it and ends the loop.
  const STOPPED = new Error("seo-audit-stopped");

  try {
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
    const { data: monthUsage, error: usageError } = await db
      .from("seo_ai_usage")
      .select("cost_eur")
      .gte("created_at", monthStart);
    if (usageError) throw usageError;
    let monthlySpendEur = (monthUsage ?? []).reduce((total, item) => total + Number(item.cost_eur), 0);
    const monthlyBudgetEur = Number(settings.monthly_ai_budget_eur ?? 5);
    const hasApiKey = Boolean(process.env.OPENROUTER_API_KEY);
    const maxRequestCostUsd = hasApiKey ? await estimateOpenRouterRequestMaxCostUsd(settings.openrouter_model) : null;
    // Free models (zero price in the OpenRouter catalogue) bypass budget accounting entirely.
    const freeModel = maxRequestCostUsd === 0;
    let usdToEurRate: number | null = null;
    if (hasApiKey && !freeModel) {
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
    let maxRequestCostEur: number | null = null;
    if (usdToEurRate !== null && maxRequestCostUsd !== null) maxRequestCostEur = maxRequestCostUsd * usdToEurRate;
    // Free models are rate-limited, not billed: allow one call per product.
    const maxAiCallsPerRun = freeModel ? settings.max_products_per_run : 3;
    let aiCallsThisRun = 0;
    let freeModelDisabled = false;
    let budgetBlocked = hasApiKey && !freeModel &&
      (maxRequestCostEur === null || monthlySpendEur + maxRequestCostEur > monthlyBudgetEur);
    const { data: activeCategories, error: categoriesError } = await db.from("categories").select("id").eq("is_active", true);
    if (categoriesError) throw categoriesError;
    const categoryIds = (activeCategories ?? []).map((category) => category.id);
    const { data: products, error: productsError } = await db
      .from("products")
      .select("id, name, slug, short_description, description, seo_title, seo_description, seo_focus_keyword, seo_keywords, features, updated_at, categories!inner(name, slug), product_images(alt)")
      .eq("is_active", true)
      .in("category_id", categoryIds)
      .order("updated_at", { ascending: true })
      .limit(settings.max_products_per_run);
    if (productsError) throw productsError;

    // Catalogue-wide view for duplicate titles / keyword cannibalisation, plus the city for local SEO.
    const [{ data: catalogueSeo, error: catalogueError }, { data: company }] = await Promise.all([
      db.from("products").select("id, name, category_id, short_description, description, seo_title, seo_focus_keyword").eq("is_active", true),
      db.from("company_settings").select("city").eq("id", 1).maybeSingle(),
    ]);
    if (catalogueError) throw catalogueError;
    const productNames = new Map((catalogueSeo ?? []).map((item) => [item.id, item.name]));
    const similarProducts = findNearDuplicates((catalogueSeo ?? []).map((item) => ({
      key: item.id,
      text: `${plainText(item.short_description)} ${plainText(item.description)}`,
    })));
    const countBy = (values: (string | null)[]) => {
      const counts = new Map<string, number>();
      for (const value of values) {
        const key = value ? normalizeForMatch(value) : "";
        if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return counts;
    };
    const titleCounts = countBy((catalogueSeo ?? []).map((item) => item.seo_title));
    const focusCounts = countBy((catalogueSeo ?? []).map((item) => item.seo_focus_keyword));
    const isShared = (counts: Map<string, number>, value: string | null) => Boolean(value && (counts.get(normalizeForMatch(value)) ?? 0) > 1);

    const discoveredCount = products?.length ?? 0;
    const { data: discoveredRow, error: discoveredProgressError } = await db.from("seo_runs")
      .update({ products_discovered: discoveredCount, products_audited: 0 })
      .eq("id", runId)
      .eq("status", "running")
      .select("id")
      .maybeSingle();
    if (discoveredProgressError) throw discoveredProgressError;
    if (!discoveredRow) throw STOPPED;

    let productsAudited = 0;
    let findingsCount = 0;
    let proposalsCount = 0;
    let aiFailures = 0;
    for (const product of products ?? []) {
      const normalized: SeoProductInput = {
        ...product,
        categories: Array.isArray(product.categories) ? product.categories[0] ?? null : product.categories,
        product_images: product.product_images ?? [],
      };
      const auditContext = {
        city: company?.city ?? null,
        duplicateTitle: isShared(titleCounts, product.seo_title),
        duplicateFocusKeyword: isShared(focusCounts, product.seo_focus_keyword),
        similarTo: productNames.get(similarProducts.get(product.id)?.key ?? "") ?? null,
      };
      const audit = auditProductSeo(normalized, auditContext);
      let aiSuggestions: typeof audit.suggestions = [];
      if (freeModel && !freeModelDisabled && aiCallsThisRun < maxAiCallsPerRun) {
        try {
          const aiResult = await generateOpenRouterSeoSuggestions(normalized, audit, settings.openrouter_model, { free: true, context: auditContext, prompt: settings.ai_prompt });
          aiSuggestions = aiResult.suggestions;
          if (aiResult.warning) aiFailures += 1;
          aiCallsThisRun += 1;
        } catch (error) {
          // Usually a free-tier rate limit: stop AI for this run, keep deterministic suggestions.
          aiFailures += 1;
          freeModelDisabled = true;
          console.error("[seo/openrouter] Free model failed; AI disabled for this run.", product.id, error);
        }
      } else if (!freeModel && hasApiKey && usdToEurRate !== null && maxRequestCostEur !== null && !budgetBlocked && aiCallsThisRun < maxAiCallsPerRun) {
        const { data: reservationId, error: reservationError } = await db.rpc("reserve_seo_ai_usage", {
          p_run_id: runId,
          p_product_id: product.id,
          p_model: settings.openrouter_model,
          p_max_cost_eur: maxRequestCostEur,
        });
        if (reservationError) {
          aiFailures += 1;
          budgetBlocked = true;
          console.error("[seo/openrouter] Budget reservation failed; AI disabled for this run.", reservationError);
        } else if (!reservationId) {
          budgetBlocked = true;
        } else {
          let aiResult: Awaited<ReturnType<typeof generateOpenRouterSeoSuggestions>> | null = null;
          try {
            aiResult = await generateOpenRouterSeoSuggestions(normalized, audit, settings.openrouter_model, { context: auditContext, prompt: settings.ai_prompt });
          } catch (error) {
            aiFailures += 1;
            const { error: finalizeError } = await db.rpc("finalize_seo_ai_usage", {
              p_usage_id: reservationId,
              p_cost_usd: null,
              p_cost_eur: Math.max(monthlyBudgetEur - monthlySpendEur, 0),
              p_usd_to_eur_rate: usdToEurRate,
              p_input_tokens: null,
              p_output_tokens: null,
              p_cost_status: "unknown_blocking",
            });
            if (finalizeError) console.error("[seo/openrouter] Could not finalize failed usage reservation.", finalizeError);
            monthlySpendEur = monthlyBudgetEur;
            budgetBlocked = true;
            console.error("[seo/openrouter] Generation failed; budget blocked conservatively.", product.id, error);
          }

          if (aiResult) {
            const costEur = aiResult.costUsd * usdToEurRate;
            const { error: finalizeError } = await db.rpc("finalize_seo_ai_usage", {
              p_usage_id: reservationId,
              p_cost_usd: aiResult.costUsd,
              p_cost_eur: costEur,
              p_usd_to_eur_rate: usdToEurRate,
              p_input_tokens: aiResult.inputTokens,
              p_output_tokens: aiResult.outputTokens,
              p_cost_status: "reported",
            });
            if (finalizeError) {
              budgetBlocked = true;
              throw new Error("Impossible de confirmer la comptabilisation du coût OpenRouter ; l'audit est arrêté par précaution.");
            }
            aiSuggestions = aiResult.suggestions;
            if (aiResult.warning) aiFailures += 1;
            if (aiResult.costUsd > 0) aiCallsThisRun += 1;
            monthlySpendEur += costEur;
            budgetBlocked = maxRequestCostEur === null || monthlySpendEur + maxRequestCostEur > monthlyBudgetEur;
          }
        }
      }
      const suggestions = aiSuggestions.length
        ? [...audit.suggestions.filter((item) => !aiSuggestions.some((ai) => ai.fieldName === item.fieldName)), ...aiSuggestions]
        : audit.suggestions;
      const sourceHash = hashSeoProductSource(normalized);
      const { data: savedAudit, error: auditError } = await db.from("seo_page_audits").insert({
        run_id: runId,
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

      productsAudited += 1;
      const { data: progressRow, error: progressError } = await db.from("seo_runs")
        .update({
          products_audited: productsAudited,
          findings_count: findingsCount,
          proposals_count: proposalsCount,
        })
        .eq("id", runId)
        .eq("status", "running")
        .select("id")
        .maybeSingle();
      if (progressError) throw progressError;
      if (!progressRow) throw STOPPED;
    }

    // Category and CMS pages: deterministic findings only. A failure here is logged, never fails the product audit.
    let pageAudits: PageAuditSummary = { categories: 0, pages: 0, findings: 0, error: null };
    try {
      pageAudits = await auditCategoryAndCmsPages(db, runId, catalogueSeo ?? []);
    } catch (error) {
      pageAudits.error = error instanceof Error ? error.message : "Erreur inattendue.";
      console.error("[seo] Category/CMS audit failed.", error);
      await db.from("seo_agent_events").insert({ run_id: runId, event_type: "page_audit_failed", status: "warning", message: `Audit catégories/pages CMS interrompu : ${pageAudits.error}`.slice(0, 2000) });
    }

    const { data: completedRow, error: updateError } = await db.from("seo_runs").update({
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
        ai_free_model: freeModel,
        ai_calls_this_run: aiCallsThisRun,
        ai_max_calls_per_run: maxAiCallsPerRun,
        ai_max_request_cost_eur: maxRequestCostEur,
        ai_currency_rate_available: usdToEurRate !== null,
        publication: "manual_approval_required",
        categories_audited: pageAudits.categories,
        cms_pages_audited: pageAudits.pages,
        page_findings_count: pageAudits.findings,
        page_audit_error: pageAudits.error,
      },
    }).eq("id", runId).eq("status", "running").select("id").maybeSingle();
    if (updateError) throw updateError;
    if (!completedRow) throw STOPPED;

    await db.from("seo_agent_events").insert({
      run_id: runId,
      event_type: "audit_completed",
      status: "success",
      message: `Audit terminé : ${products?.length ?? 0} fiche(s), ${findingsCount} constat(s), ${proposalsCount} proposition(s), ${aiFailures} échec(s) IA. Budget IA : ${monthlySpendEur.toFixed(2)} € / ${monthlyBudgetEur.toFixed(2)} € ce mois.`,
    });
    revalidatePath("/admin/seo");
    return { ok: true, data: { runId: runId }, message: `Audit terminé : ${products?.length ?? 0} fiche(s) analysée(s), ${proposalsCount} proposition(s) à examiner. Budget IA : ${monthlySpendEur.toFixed(2)} € / ${monthlyBudgetEur.toFixed(2)} € ce mois.` };
  } catch (error) {
    if (error === STOPPED) {
      revalidatePath("/admin/seo");
      return { ok: true, data: { runId }, message: "Audit SEO arrêté." };
    }
    // Supabase errors are plain objects ({ message, code, details }), not Error instances.
    const raw = error as { message?: unknown; code?: unknown; details?: unknown } | null;
    const message = typeof raw?.message === "string" && raw.message
      ? [raw.message, raw.details, raw.code].filter((part) => typeof part === "string" && part).join(" — ")
      : "Erreur inattendue pendant l'audit SEO.";
    console.error("[seo/audit] Run failed.", runId, error);
    await db.from("seo_runs").update({ status: "failed", finished_at: new Date().toISOString(), error_message: message }).eq("id", runId);
    await db.from("seo_agent_events").insert({ run_id: runId, event_type: "audit_failed", status: "error", message: message.slice(0, 2000) });
    return { ok: false, error: "L'audit SEO a échoué. Consultez l'historique pour plus de détails." };
  }
}

type PageAuditSummary = { categories: number; pages: number; findings: number; error: string | null };

const hashOf = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

/** Audits every visible category page and every published CMS page/post, storing findings in seo_page_audits. */
async function auditCategoryAndCmsPages(
  db: SupabaseClient<Database>,
  runId: string,
  activeProducts: { category_id: string }[],
): Promise<PageAuditSummary> {
  const site = publicEnv.siteUrl;
  const [{ data: categories, error: categoriesError }, { data: published, error: pagesError }] = await Promise.all([
    db.from("categories").select("id, name, slug, parent_id, sort_order, description, intro, image_url, seo_title, seo_description, seo_focus_keyword").eq("is_active", true),
    db.from("published_pages").select("id, kind, slug, content"),
  ]);
  if (categoriesError) throw categoriesError;
  if (pagesError) throw pagesError;

  const rows: Database["public"]["Tables"]["seo_page_audits"]["Insert"][] = [];

  // Categories: same visibility rule as the public catalogue (a hidden parent hides its subtree).
  const tree = categoryTree(categories ?? []);
  const productsPerCategory = new Map<string, number>();
  for (const product of activeProducts) productsPerCategory.set(product.category_id, (productsPerCategory.get(product.category_id) ?? 0) + 1);
  const countBy = (values: (string | null)[]) => {
    const counts = new Map<string, number>();
    for (const value of values) if (value?.trim()) counts.set(normalizeForMatch(value), (counts.get(normalizeForMatch(value)) ?? 0) + 1);
    return (value: string | null) => Boolean(value?.trim() && (counts.get(normalizeForMatch(value)) ?? 0) > 1);
  };
  const sharedCategoryTitle = countBy(tree.list.map((c) => c.seo_title));
  const sharedCategoryFocus = countBy(tree.list.map((c) => c.seo_focus_keyword));
  const similarCategories = findNearDuplicates(tree.list.map((c) => ({ key: c.id, text: `${plainText(c.description)} ${plainText(c.intro)}` })));
  const categoryNames = new Map(tree.list.map((c) => [c.id, c.name]));
  for (const category of tree.list) {
    const activeCount = tree.descendantIds(category.id).reduce((total, id) => total + (productsPerCategory.get(id) ?? 0), 0);
    const audit = auditCategorySeo({ ...category, activeProducts: activeCount }, {
      duplicateTitle: sharedCategoryTitle(category.seo_title),
      duplicateFocusKeyword: sharedCategoryFocus(category.seo_focus_keyword),
      similarTo: categoryNames.get(similarCategories.get(category.id)?.key ?? "") ?? null,
    });
    rows.push({
      run_id: runId,
      category_id: category.id,
      url: `${site}/catalogue?categorie=${category.slug}`,
      page_type: "category",
      score: audit.score,
      observed_title: category.seo_title,
      observed_description: category.seo_description,
      observed_h1: category.name,
      source_hash: hashOf([category.name, category.description, category.intro, category.seo_title, category.seo_description, category.seo_focus_keyword, activeCount]),
      findings: audit.findings,
    });
  }

  // CMS pages and blog posts (published snapshots only, never drafts).
  const pages = (published ?? []).flatMap((page) => page.id && page.kind && page.slug
    ? [{ id: page.id, kind: page.kind, slug: page.slug, content: readContent(page.content) }]
    : []);
  const sharedPageTitle = countBy(pages.map((p) => p.content.seo_title || p.content.title));
  const similarPages = findNearDuplicates(pages.map((p) => ({ key: p.id, text: `${p.content.excerpt} ${cmsOutline(p.content.blocks).text}` })));
  const pageTitles = new Map(pages.map((p) => [p.id, p.content.title]));
  for (const page of pages) {
    const audit = auditCmsSeo({ kind: page.kind, ...page.content }, {
      duplicateTitle: sharedPageTitle(page.content.seo_title || page.content.title),
      similarTo: pageTitles.get(similarPages.get(page.id)?.key ?? "") ?? null,
    });
    const path = page.kind === "post" ? `/blog/${page.slug}` : page.slug === HOME_SLUG ? "/" : `/${page.slug}`;
    rows.push({
      run_id: runId,
      page_id: page.id,
      url: `${site}${path}`,
      page_type: page.kind,
      score: audit.score,
      observed_title: page.content.seo_title || page.content.title,
      observed_description: page.content.description || null,
      observed_h1: page.content.title,
      source_hash: hashOf(page.content),
      findings: audit.findings,
    });
  }

  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await db.from("seo_page_audits").insert(rows.slice(i, i + 100));
    if (error) throw error;
  }
  return {
    categories: tree.list.length,
    pages: pages.length,
    findings: rows.reduce((total, row) => total + (Array.isArray(row.findings) ? row.findings.length : 0), 0),
    error: null,
  };
}

export async function runSeoAuditSystem(): Promise<ActionResult<{ runId: string }>> {
  const db = createAdminClient();
  if (!db) return { ok: false, error: "SUPABASE_SECRET_KEY est manquante pour l'exécution planifiée." };
  return executeSeoAudit(db, "cron");
}
