"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/errors";
import { closingDurationSeconds } from "@/lib/eric/budget";
import { notifyRentalConfirmed } from "@/lib/services/notifications";
import { ERIC_TOOL_NAMES, isEricToolName } from "@/lib/eric/config";
import { buildEricInstructions, createEricToken, ericApiKeyConfigured, getEricSettings } from "@/lib/eric/server";
import { runEricTool } from "@/lib/eric/tools";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const uuid = z.uuid();

/** Executes a tool requested by Gemini during an open session owned by the caller. */
export async function runEricToolAction(sessionId: string, name: string, args: unknown): Promise<Record<string, unknown>> {
  const { user } = await requireAdmin();
  if (!uuid.safeParse(sessionId).success || !isEricToolName(name)) return { erreur: "Outil inconnu." };
  const db = await createClient();
  const [{ data: session }, settings] = await Promise.all([
    db.from("eric_sessions").select("id").eq("id", sessionId).eq("admin_id", user.id).is("ended_at", null).maybeSingle(),
    getEricSettings(db),
  ]);
  if (!session) return { erreur: "Session terminée." };
  if (!settings?.allowed_tools.includes(name)) return { erreur: "Cet outil est désactivé dans les réglages." };
  return runEricTool(db, name, args, { adminId: user.id, sessionId });
}

const actionUuid = z.uuid();

/** Claim and execute a proposal only after an explicit authenticated admin click. */
export async function approveEricAction(proposalId: string): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!actionUuid.safeParse(proposalId).success) return { ok: false, error: "Proposition invalide." };
  const db = await createClient();
  const actionDb = db;
  const now = new Date().toISOString();
  const { data: proposal, error: claimError } = await actionDb.from("eric_action_requests")
    .update({ status: "executing", approved_by: user.id })
    .eq("id", proposalId).eq("status", "pending").gt("expires_at", now)
    .select("id,action_type,payload,summary").maybeSingle();
  if (claimError) return fail(claimError);
  if (!proposal) {
    await actionDb.from("eric_action_requests").update({ status: "expired" })
      .eq("id", proposalId).eq("status", "pending").lte("expires_at", now);
    return { ok: false, error: "Cette proposition a expiré, a déjà été traitée ou n'est plus disponible." };
  }

  try {
    let result: Record<string, unknown>;
    if (proposal.action_type === "create_quote_draft") {
      const payload = proposal.payload as { request_id?: string };\n      const requestId = z.uuid().parse(payload.request_id);
      const { data: quoteId, error } = await actionDb.rpc("eric_create_quote_draft", { p_request_id: requestId });
      if (error || !quoteId) throw new Error(error?.message ?? "Création du devis impossible.");
      const { data: quote } = await actionDb.from("quotes").select("quote_number").eq("id", quoteId).maybeSingle();
      result = { quoteId, quoteNumber: quote?.quote_number ?? null };
      revalidatePath("/admin/demandes", "layout");
      revalidatePath("/admin/devis", "layout");
    } else if (proposal.action_type === "confirm_rental") {
      const payload = proposal.payload as { quote_id?: string };\n      const quoteId = z.uuid().parse(payload.quote_id);
      const { data: rentalId, error } = await db.rpc("confirm_rental", { p_quote_id: quoteId });
      if (error || !rentalId) throw new Error(error?.message ?? "Confirmation de la location impossible.");
      await notifyRentalConfirmed(rentalId);
      const { data: rental } = await actionDb.from("rentals").select("rental_number").eq("id", rentalId).maybeSingle();
      result = { rentalId, rentalNumber: rental?.rental_number ?? null };
      revalidatePath("/admin/locations", "layout");
      revalidatePath("/admin/devis", "layout");
      revalidatePath("/admin/demandes", "layout");
    } else {
      throw new Error("Type de proposition non pris en charge.");
    }

    const { error: completeError } = await actionDb.from("eric_action_requests")
      .update({ status: "completed", executed_at: new Date().toISOString(), result: result as Json, error: null })
      .eq("id", proposalId).eq("status", "executing");
    if (completeError) throw completeError;
    revalidatePath("/admin/eric");
    return { ok: true, data: undefined, message: "Action exécutée avec succès." };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message.slice(0, 500) : "Erreur d'exécution inconnue.";
    await actionDb.from("eric_action_requests")
      .update({ status: "failed", executed_at: new Date().toISOString(), error: message })
      .eq("id", proposalId).eq("status", "executing");
    revalidatePath("/admin/eric");
    return { ok: false, error: `Échec de l'exécution : ${message}` };
  }
}

/** Reject a pending proposal without performing any business write. */
export async function rejectEricAction(proposalId: string): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!actionUuid.safeParse(proposalId).success) return { ok: false, error: "Proposition invalide." };
  const db = await createClient();
  const actionDb = db as unknown as SupabaseClient<any>;
  const { data, error } = await actionDb.from("eric_action_requests")
    .update({ status: "rejected", approved_by: user.id })
    .eq("id", proposalId).eq("status", "pending").select("id").maybeSingle();
  if (error) return fail(error);
  if (!data) return { ok: false, error: "Cette proposition a déjà été traitée." };
  revalidatePath("/admin/eric");
  return { ok: true, data: undefined, message: "Proposition refusée." };
}

const endSchema = z.object({
  reason: z.enum(["user", "timeout", "error", "disconnected"]),
  toolsUsed: z.array(z.string().max(40)).max(200),
  inputTokens: z.number().int().min(0).nullable(),
  outputTokens: z.number().int().min(0).nullable(),
});

/** Closes a session; duration and cost are computed server-side from the recorded start time. */
export async function endEricSession(sessionId: string, input: unknown): Promise<ActionResult> {
  const { user } = await requireAdmin();
  const parsed = endSchema.safeParse(input);
  if (!uuid.safeParse(sessionId).success || !parsed.success) return { ok: false, error: "Fin de session invalide." };
  const db = await createClient();
  const [{ data: session }, settings] = await Promise.all([
    db.from("eric_sessions").select("started_at, max_minutes").eq("id", sessionId).eq("admin_id", user.id).is("ended_at", null).maybeSingle(),
    getEricSettings(db),
  ]);
  if (!session) return { ok: true, data: undefined };
  const now = new Date();
  const seconds = closingDurationSeconds(session.started_at, now, session.max_minutes);
  const { error } = await db.from("eric_sessions").update({
    ended_at: now.toISOString(),
    duration_seconds: seconds,
    estimated_cost_eur: Number(((seconds / 60) * Number(settings?.cost_per_minute_eur ?? 0)).toFixed(4)),
    end_reason: parsed.data.reason,
    tools_used: [...new Set(parsed.data.toolsUsed.filter(isEricToolName))],
    input_tokens: parsed.data.inputTokens,
    output_tokens: parsed.data.outputTokens,
  }).eq("id", sessionId).eq("admin_id", user.id).is("ended_at", null);
  if (error) return fail(error);
  revalidatePath("/admin/eric");
  return { ok: true, data: undefined };
}

const settingsSchema = z.object({
  enabled: z.boolean(),
  show_on_site: z.boolean(),
  model: z.string().trim().min(3, "Modèle requis.").max(100).regex(/^[a-z0-9.\-/]+$/i, "Identifiant de modèle invalide."),
  voice: z.string().trim().min(1, "Voix requise.").max(50).regex(/^[A-Za-z-]+$/, "Nom de voix invalide."),
  language_code: z.string().trim().regex(/^[a-z]{2}(-[A-Z]{2})?$/, "Code de langue attendu, ex. fr-FR."),
  instructions: z.string().trim().max(4000, "4 000 caractères maximum."),
  max_session_minutes: z.number().int().min(1).max(15),
  max_sessions_per_day: z.number().int().min(1).max(200),
  monthly_budget_eur: z.number().min(0).max(10_000),
  cost_per_minute_eur: z.number().min(0).max(100),
  allowed_tools: z.array(z.enum(ERIC_TOOL_NAMES as [string, ...string[]])).max(ERIC_TOOL_NAMES.length),
  show_transcript: z.boolean(),
});
export type EricSettingsInput = z.infer<typeof settingsSchema>;

export async function saveEricSettings(input: unknown): Promise<ActionResult> {
  const { user } = await requireAdmin();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Réglages invalides." };
  const db = await createClient();
  const { error } = await db.from("eric_settings").update({ ...parsed.data, updated_by: user.id }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined, message: "Réglages d'Eric enregistrés." };
}

/** Checks the API key and the token configuration without opening a voice session. */
export async function testEricConnection(): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (!ericApiKeyConfigured()) return { ok: false, error: "GEMINI_API_KEY n'est pas configurée sur le serveur." };
  const db = await createClient();
  const settings = await getEricSettings(db);
  if (!settings) return { ok: false, error: "Réglages d'Eric introuvables : appliquez la migration." };
  try {
    await createEricToken(settings, buildEricInstructions(settings, { path: "/admin/eric", title: "Test" }, profile.first_name));
    return { ok: true, data: undefined, message: `Connexion à Gemini réussie (jeton créé pour ${settings.model}).` };
  } catch (error) {
    console.error("[eric] Connection test failed.", error);
    return { ok: false, error: "Échec de la création du jeton Gemini : vérifiez la clé API et le modèle." };
  }
}
