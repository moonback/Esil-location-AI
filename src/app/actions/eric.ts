"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/errors";
import { closingDurationSeconds } from "@/lib/eric/budget";
import { notifyRentalConfirmed } from "@/lib/services/notifications";
import { ERIC_PUBLIC_TOOLS, ERIC_TOOL_NAMES, ERIC_TOOLS, isEricToolName } from "@/lib/eric/config";
import { buildEricInstructions, createEricToken, ericApiKeyConfigured, getEricSettings } from "@/lib/eric/server";
import { runEricTool } from "@/lib/eric/tools";
import { saveProduct } from "@/app/actions/admin-catalog";
import { createClient } from "@/lib/supabase/server";
import type { Json, Tables } from "@/types/database";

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
  const result = await runEricTool(db, name, args, { adminId: user.id, sessionId });
  // Every action, voice or written, is logged so the admin can review it; a logging failure never blocks the tool.
  await db.from("eric_messages").insert({ session_id: sessionId, kind: "tool", content: ERIC_TOOLS[name].label, tool_name: name, tool_args: clipJson(args ?? {}), tool_result: clipJson(result) });
  return result;
}

function clipJson(value: unknown): Json {
  const text = JSON.stringify(value) ?? "null";
  return text.length <= 6000 ? (JSON.parse(text) as Json) : { apercu: `${text.slice(0, 6000)}…` };
}

export type EricMessage = Tables<"eric_messages">;
export type EricChatSummary = { id: string; started_at: string; title: string | null; preview: string };

/** Opens one of the caller's written conversations, or the latest one when no id is given. */
export async function getEricChat(sessionId: string | null): Promise<{ sessionId: string; messages: EricMessage[] } | null> {
  const { user } = await requireAdmin();
  if (sessionId !== null && !uuid.safeParse(sessionId).success) return null;
  const db = await createClient();
  let query = db.from("eric_sessions").select("id").eq("admin_id", user.id).eq("mode", "text");
  query = sessionId ? query.eq("id", sessionId) : query.order("started_at", { ascending: false }).limit(1);
  const { data: session } = await query.maybeSingle();
  if (!session) return null;
  const { data: messages } = await db.from("eric_messages").select("*").eq("session_id", session.id).order("created_at");
  return { sessionId: session.id, messages: messages ?? [] };
}

/** The caller's last written conversations, optionally filtered by a search in their titles and messages. */
export async function listEricChats(search = ""): Promise<EricChatSummary[]> {
  const { user } = await requireAdmin();
  const db = await createClient();
  const term = search.trim().slice(0, 100);
  let ids: string[] | null = null;
  if (term) {
    // Escaped so % and _ typed by the admin match literally.
    const pattern = `%${term.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    const [{ data: byMessage }, { data: byTitle }] = await Promise.all([
      db.from("eric_messages").select("session_id").in("kind", ["admin", "eric"]).ilike("content", pattern).limit(300),
      db.from("eric_sessions").select("id").eq("admin_id", user.id).eq("mode", "text").ilike("title", pattern).limit(100),
    ]);
    ids = [...new Set([...(byMessage ?? []).map((row) => row.session_id), ...(byTitle ?? []).map((row) => row.id)])];
    if (!ids.length) return [];
  }
  let query = db.from("eric_sessions")
    .select("id, started_at, title, eric_messages(content)")
    .eq("admin_id", user.id).eq("mode", "text").eq("eric_messages.kind", "admin");
  if (ids) query = query.in("id", ids);
  const { data } = await query
    .order("started_at", { ascending: false }).limit(30)
    .order("created_at", { referencedTable: "eric_messages" }).limit(1, { referencedTable: "eric_messages" });
  return (data ?? []).map((row) => ({ id: row.id, started_at: row.started_at, title: row.title, preview: row.title ?? row.eric_messages[0]?.content.slice(0, 80) ?? "Conversation vide" }));
}

const renameSchema = z.object({ id: z.uuid(), title: z.string().trim().max(120, "120 caractères maximum.") });

/** Renames one of the caller's written conversations; an empty title restores the first-message preview. */
export async function renameEricChat(input: unknown): Promise<ActionResult> {
  const { user } = await requireAdmin();
  const parsed = renameSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Titre invalide." };
  const db = await createClient();
  const { data, error } = await db.from("eric_sessions").update({ title: parsed.data.title || null })
    .eq("id", parsed.data.id).eq("admin_id", user.id).eq("mode", "text").select("id");
  if (error) return fail(error);
  if (!data?.length) return { ok: false, error: "Conversation introuvable." };
  return { ok: true, data: undefined };
}

/** Deletes one of the caller's written conversations and its messages; proposals already made are kept. */
export async function deleteEricChat(id: string): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Conversation invalide." };
  const db = await createClient();
  const { data, error } = await db.from("eric_sessions").delete().eq("id", id).eq("admin_id", user.id).eq("mode", "text").select("id");
  if (error) return fail(error);
  if (!data?.length) return { ok: false, error: "Conversation introuvable." };
  revalidatePath("/admin/assistant");
  return { ok: true, data: undefined };
}


/** Permanently deletes all assistant sessions for admins; messages cascade, approval requests remain (session_id becomes null). */
export async function deleteAllEricSessions(): Promise<ActionResult> {
  await requireAdmin();
  const db = await createClient();
  const { error } = await db.from("eric_sessions").delete().not("id", "is", null);
  if (error) return fail(error);
  revalidatePath("/admin/assistant");
  return { ok: true, data: undefined, message: "Toutes les sessions de l’assistant ont été supprimées." };
}

const actionUuid = z.uuid();

export type EricProposal = { id: string; action_type: string; status: string; summary: Json; payload: Json; expires_at: string };

/** Reads one proposal for the in-call authorisation dialog. */
export async function getEricProposal(proposalId: string): Promise<EricProposal | null> {
  await requireAdmin();
  if (!actionUuid.safeParse(proposalId).success) return null;
  const db = await createClient();
  const { data } = await db.from("eric_action_requests").select("id,action_type,status,summary,payload,expires_at").eq("id", proposalId).maybeSingle();
  return data;
}

/** Claim and execute a proposal only after an explicit authenticated admin click. */
export async function approveEricAction(proposalId: string): Promise<ActionResult<Record<string, unknown>>> {
  await requireAdmin();
  if (!actionUuid.safeParse(proposalId).success) return { ok: false, error: "Proposition invalide." };
  const db = await createClient();
  const { data: claimed, error: claimError } = await db.rpc("claim_eric_action_request", { p_id: proposalId });
  if (claimError) return fail(claimError);
  if (!claimed) return { ok: false, error: "Cette proposition a expiré, a déjà été traitée ou n'est plus disponible." };
  const proposal = claimed as { id: string; action_type: string; payload: Json };

  try {
    let result: Record<string, unknown>;
    if (proposal.action_type === "create_quote_draft") {
      const payload = proposal.payload as { request_id?: string };
      const requestId = z.uuid().parse(payload.request_id);
      const { data: quoteId, error } = await db.rpc("eric_create_quote_draft", { p_request_id: requestId });
      if (error || !quoteId) throw new Error(error?.message ?? "Création du devis impossible.");
      const { data: quote } = await db.from("quotes").select("quote_number").eq("id", quoteId).maybeSingle();
      result = { quoteId, quoteNumber: quote?.quote_number ?? null };
      revalidatePath("/admin/demandes", "layout");
      revalidatePath("/admin/devis", "layout");
    } else if (proposal.action_type === "confirm_rental") {
      const payload = proposal.payload as { quote_id?: string };
      const quoteId = z.uuid().parse(payload.quote_id);
      const { data: rentalId, error } = await db.rpc("confirm_rental", { p_quote_id: quoteId });
      if (error || !rentalId) throw new Error(error?.message ?? "Confirmation de la location impossible.");
      await notifyRentalConfirmed(rentalId).catch((notificationError) => { console.error("[eric] Rental notification failed after confirmation.", notificationError); });
      const { data: rental } = await db.from("rentals").select("rental_number").eq("id", rentalId).maybeSingle();
      result = { rentalId, rentalNumber: rental?.rental_number ?? null };
      revalidatePath("/admin/locations", "layout");
      revalidatePath("/admin/devis", "layout");
      revalidatePath("/admin/demandes", "layout");
    } else if (proposal.action_type === "create_product") {
      // saveProduct re-validates the payload with productSchema and sanitizes the description.
      const saved = await saveProduct(null, proposal.payload);
      if (!saved.ok) throw new Error(saved.error);
      const { data: product } = await db.from("products").select("name").eq("id", saved.data.id).maybeSingle();
      result = { productId: saved.data.id, productName: product?.name ?? null };
      revalidatePath("/admin/produits", "layout");
    } else {
      throw new Error("Type de proposition non pris en charge.");
    }

    const { data: completed, error: completeError } = await db.rpc("complete_eric_action_request", { p_id: proposalId, p_result: result as Json });
    if (completeError || !completed) throw new Error(completeError?.message ?? "Impossible d'enregistrer le résultat de l'action.");
    revalidatePath("/admin/assistant");
    return { ok: true, data: result, message: "Action exécutée avec succès." };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message.slice(0, 500) : "Erreur d'exécution inconnue.";
    await db.rpc("fail_eric_action_request", { p_id: proposalId, p_error: message });
    revalidatePath("/admin/assistant");
    return { ok: false, error: `Échec de l'exécution : ${message}` };
  }
}

/** Reject a pending proposal without performing any business write. */
export async function rejectEricAction(proposalId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!actionUuid.safeParse(proposalId).success) return { ok: false, error: "Proposition invalide." };
  const db = await createClient();
  const { data, error } = await db.rpc("reject_eric_action_request", { p_id: proposalId });
  if (error) return fail(error);
  if (!data) return { ok: false, error: "Cette proposition a déjà été traitée." };
  revalidatePath("/admin/assistant");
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
  revalidatePath("/admin/assistant");
  return { ok: true, data: undefined };
}

const settingsSchema = z.object({
  enabled: z.boolean(),
  show_on_site: z.boolean(),
  // Injected into the system prompt: letters, spaces, apostrophes and hyphens only.
  assistant_name: z.string().trim().min(1, "Nom requis.").max(40, "40 caractères maximum.").regex(/^[\p{L}\p{M}' -]+$/u, "Lettres, espaces, apostrophes et tirets uniquement."),
  model: z.string().trim().min(3, "Modèle requis.").max(100).regex(/^[a-z0-9.\-/]+$/i, "Identifiant de modèle invalide."),
  // Gemini id, or OpenRouter "vendor/model" (the slash routes the chat through OpenRouter).
  chat_model: z.string().trim().regex(/^[a-zA-Z0-9._:/-]{3,160}$/, "Identifiant de modèle du chat invalide."),
  voice: z.string().trim().min(1, "Voix requise.").max(50).regex(/^[A-Za-z-]+$/, "Nom de voix invalide."),
  language_code: z.string().trim().regex(/^[a-z]{2}(-[A-Z]{2})?$/, "Code de langue attendu, ex. fr-FR."),
  instructions: z.string().trim().max(4000, "4 000 caractères maximum."),
  max_session_minutes: z.number().int().min(1).max(15),
  max_sessions_per_day: z.number().int().min(1).max(200),
  monthly_budget_eur: z.number().min(0).max(10_000),
  cost_per_minute_eur: z.number().min(0).max(100),
  allowed_tools: z.array(z.enum(ERIC_TOOL_NAMES as [string, ...string[]])).max(ERIC_TOOL_NAMES.length),
  show_transcript: z.boolean(),
  // Empty = reuse the CMS model (then the SEO one).
  search_model: z.string().trim().max(160).regex(/^([a-zA-Z0-9._:/-]{3,160})?$/, "Identifiant de modèle OpenRouter invalide."),
  // Public written chat (/assistant). Empty model = same as the admin chat.
  public_chat_model: z.string().trim().max(160).regex(/^([a-zA-Z0-9._:/-]{3,160})?$/, "Identifiant de modèle du chat public invalide."),
  public_instructions: z.string().trim().max(2000, "Consignes du chat public : 2 000 caractères maximum."),
  public_greeting: z.string().trim().max(120, "Titre d'accueil : 120 caractères maximum."),
  public_suggestions: z.array(z.string().trim().min(1).max(120, "Suggestion : 120 caractères maximum.")).max(6, "6 suggestions maximum."),
  public_suggestions_enabled: z.boolean(),
  public_allowed_tools: z.array(z.enum(ERIC_PUBLIC_TOOLS)).max(ERIC_PUBLIC_TOOLS.length),
  public_messages_per_10min: z.number().int().min(1).max(200),
});
export type EricSettingsInput = z.infer<typeof settingsSchema>;

export async function saveEricSettings(input: unknown): Promise<ActionResult> {
  const { user } = await requireAdmin();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Réglages invalides." };
  const db = await createClient();
  const { error } = await db.from("eric_settings").update({ ...parsed.data, search_model: parsed.data.search_model || null, public_chat_model: parsed.data.public_chat_model || null, updated_by: user.id }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined, message: "Réglages de l'assistant enregistrés." };
}

/** Checks the API key and the token configuration without opening a voice session. */
export async function testEricConnection(): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (!ericApiKeyConfigured()) return { ok: false, error: "GEMINI_API_KEY n'est pas configurée sur le serveur." };
  const db = await createClient();
  const settings = await getEricSettings(db);
  if (!settings) return { ok: false, error: "Réglages d'Eric introuvables : appliquez la migration." };
  try {
    await createEricToken(settings, buildEricInstructions(settings, { path: "/admin/assistant", title: "Test" }, profile.first_name));
    return { ok: true, data: undefined, message: `Connexion à Gemini réussie (jeton créé pour ${settings.model}).` };
  } catch (error) {
    console.error("[eric] Connection test failed.", error);
    return { ok: false, error: "Échec de la création du jeton Gemini : vérifiez la clé API et le modèle." };
  }
}
