"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/errors";
import { hashSeoProductSource, keywordSetValue, parseKeywordSet, SEO_LIMITS, type SeoProductInput } from "@/lib/seo/audit";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { executeSeoAudit } from "@/lib/seo/run-audit";
import { syncSearchConsole } from "@/lib/seo/search-console-sync";

const uuid = z.uuid();
const keywordSetSchema = z.object({
  focus: z.string().trim().max(100),
  keywords: z.array(z.string().trim().min(1).max(100)).max(SEO_LIMITS.maxKeywords),
});

export async function runSeoAudit(): Promise<ActionResult<{ runId: string }>> {
  await requireAdmin();
  const db = createAdminClient() ?? await createClient();

  const runId = crypto.randomUUID();
  const { error } = await db.from("seo_runs").insert({
    id: runId,
    trigger_source: "manual",
    status: "queued",
    idempotency_key: `manual:${runId}`,
  });
  if (error) return fail(error);

  after(async () => {
    try {
      const result = await executeSeoAudit(db, "manual", runId);
      if (!result.ok) {
        console.error("[seo/audit] Background execution failed.", runId, result.error);
        await db.from("seo_runs").update({
          status: "failed",
          finished_at: new Date().toISOString(),
          error_message: result.error,
        }).eq("id", runId).eq("status", "queued");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur inattendue pendant l'audit SEO.";
      console.error("[seo/audit] Background execution crashed.", runId, error);
      await db.from("seo_runs").update({
        status: "failed",
        finished_at: new Date().toISOString(),
        error_message: message,
      }).eq("id", runId).eq("status", "queued");
    }
  });

  return { ok: true, data: { runId }, message: "Audit SEO placé en arrière-plan." };
}

/** Stops the queued/running audit: the background loop sees the status change at its next progress write. */
export async function stopSeoAudit(): Promise<ActionResult> {
  await requireAdmin();
  const db = createAdminClient() ?? await createClient();
  const { data, error } = await db.from("seo_runs")
    .update({ status: "failed", finished_at: new Date().toISOString(), error_message: "Audit arrêté manuellement." })
    .in("status", ["queued", "running"])
    .select("id");
  if (error) return fail(error);
  if (!data?.length) return { ok: false, error: "Aucun audit en cours." };
  revalidatePath("/admin/seo");
  return { ok: true, data: undefined, message: "Audit SEO arrêté." };
}

export async function getLatestSeoAuditProgress(): Promise<ActionResult<{
  status: string;
  productsDiscovered: number;
  productsAudited: number;
  findingsCount: number;
  proposalsCount: number;
}>> {
  await requireAdmin();
  const db = await createClient();
  const { data, error } = await db.from("seo_runs")
    .select("status, products_discovered, products_audited, findings_count, proposals_count")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return fail(error);
  return {
    ok: true,
    data: {
      status: data?.status ?? "idle",
      productsDiscovered: data?.products_discovered ?? 0,
      productsAudited: data?.products_audited ?? 0,
      findingsCount: data?.findings_count ?? 0,
      proposalsCount: data?.proposals_count ?? 0,
    },
  };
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
    .select("id, name, slug, short_description, description, features, seo_title, seo_description, seo_focus_keyword, seo_keywords, updated_at, categories(name, slug)")
    .eq("id", proposal.product_id)
    .maybeSingle();
  if (productError) return fail(productError);
  if (!product) return { ok: false, error: "La fiche concernée n'existe plus." };

  const normalized: SeoProductInput = {
    ...product,
    categories: Array.isArray(product.categories) ? product.categories[0] ?? null : product.categories,
    product_images: [],
  };
  const currentValue = proposal.field_name === "seo_title"
    ? product.seo_title
    : proposal.field_name === "seo_keywords"
      ? keywordSetValue(product.seo_focus_keyword, product.seo_keywords)
      : product.seo_description;
  const sourceIsCurrent = hashSeoProductSource(normalized) === proposal.source_hash && currentValue === proposal.current_value;
  if (!sourceIsCurrent) {
    await db.from("seo_proposals").update({ status: "superseded", decided_by: user.id, decided_at: new Date().toISOString() }).eq("id", proposal.id);
    revalidatePath("/admin/seo");
    return { ok: false, error: "La fiche a changé depuis l'analyse. La proposition a été invalidée ; relancez un audit." };
  }

  let changes: { seo_title: string } | { seo_description: string } | { seo_focus_keyword: string | null; seo_keywords: string[] };
  if (proposal.field_name === "seo_keywords") {
    const parsed = keywordSetSchema.safeParse(parseKeywordSet(proposal.proposed_value));
    if (!parsed.success) return { ok: false, error: "Cette proposition de mots-clés est illisible ; relancez un audit." };
    changes = { seo_focus_keyword: parsed.data.focus || null, seo_keywords: parsed.data.keywords };
  } else {
    changes = proposal.field_name === "seo_title" ? { seo_title: proposal.proposed_value } : { seo_description: proposal.proposed_value };
  }
  const update = await db.from("products").update(changes).eq("id", product.id).eq("updated_at", product.updated_at).select("id").maybeSingle();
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

/**
 * Clears audit history, scores, findings and proposals. Product SEO metadata already applied
 * and the AI spend ledger (seo_ai_usage, run_id set null by FK) are kept.
 */
/**
 * Applies every pending proposal of one product, newest per field, through applySeoProposal so each
 * keeps its freshness and concurrency checks. Sequential on purpose: each write bumps updated_at.
 */
export async function applyAllSeoProposalsForProduct(productId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!uuid.safeParse(productId).success) return { ok: false, error: "Fiche invalide." };
  const db = await createClient();
  const { data: pending, error } = await db
    .from("seo_proposals")
    .select("id, field_name")
    .eq("product_id", productId)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (error) return fail(error);
  // An older proposal for the same field would overwrite the newest one: keep the first (newest) per field.
  const seen = new Set<string>();
  const ids = (pending ?? []).filter((p) => !seen.has(p.field_name) && seen.add(p.field_name)).map((p) => p.id);
  if (!ids.length) return { ok: false, error: "Aucune proposition en attente pour cette fiche." };

  const failures: string[] = [];
  for (const id of ids) {
    const result = await applySeoProposal(id);
    if (!result.ok) failures.push(result.error);
  }
  revalidatePath("/admin/seo");
  const applied = ids.length - failures.length;
  if (!applied) return { ok: false, error: failures[0] };
  if (failures.length) return { ok: false, error: `${applied} appliquée(s), ${failures.length} refusée(s) : ${failures[0]}` };
  return { ok: true, data: undefined, message: `${applied} métadonnée${applied > 1 ? "s" : ""} SEO appliquée${applied > 1 ? "s" : ""}.` };
}

export async function resetSeoData(): Promise<ActionResult> {
  await requireAdmin();
  const db = await createClient();
  const { count: activeRuns, error: activeError } = await db.from("seo_runs")
    .select("id", { count: "exact", head: true })
    .in("status", ["queued", "running"])
    // A run still "running" after 15 min crashed; it must not block the reset forever.
    .gte("created_at", new Date(Date.now() - 15 * 60 * 1000).toISOString());
  if (activeError) return fail(activeError);
  if (activeRuns) return { ok: false, error: "Un audit est en cours : attendez la fin avant de réinitialiser." };

  // Deleting runs cascades to seo_page_audits, then to seo_proposals.
  const { error: runsError } = await db.from("seo_runs").delete().not("id", "is", null);
  if (runsError) return fail(runsError);
  const { error: eventsError } = await db.from("seo_agent_events").delete().not("id", "is", null);
  if (eventsError) return fail(eventsError);

  revalidatePath("/admin/seo");
  return { ok: true, data: undefined, message: "Données SEO réinitialisées." };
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
/** Manual Search Console import (same idempotent upsert as the daily job). */
export async function syncSearchConsoleNow(): Promise<ActionResult> {
  await requireAdmin();
  const db = createAdminClient();
  if (!db) return { ok: false, error: "SUPABASE_SECRET_KEY est manquante : la synchronisation s'exécute côté serveur." };
  const result = await syncSearchConsole(db);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/admin/seo");
  return { ok: true, data: undefined, message: `Search Console : ${result.rows} ligne(s) importée(s) du ${result.period.start} au ${result.period.end}.` };
}
