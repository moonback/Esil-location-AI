"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/errors";
import { hashSeoProductSource, type SeoProductInput } from "@/lib/seo/audit";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { executeSeoAudit } from "@/lib/seo/run-audit";

const uuid = z.uuid();

export async function runSeoAudit(): Promise<ActionResult<{ runId: string }>> {
  await requireAdmin();
  const db = createAdminClient();
  if (!db) return { ok: false, error: "SUPABASE_SECRET_KEY est manquante pour lancer l'audit en arrière-plan." };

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