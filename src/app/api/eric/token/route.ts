import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { canAffordSession, dayStartUtc, monthlySpend, monthStartUtc } from "@/lib/eric/budget";
import { buildEricInstructions, createEricToken, ericApiKeyConfigured, getEricSettings } from "@/lib/eric/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const bodySchema = z.object({
  path: z.string().trim().startsWith("/").max(300),
  title: z.string().trim().max(200).default(""),
});

const deny = (status: number, error: string) => Response.json({ error }, { status });

/** Opens an Eric session: admin only, within quotas and budget; returns a single-use Gemini Live token. */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) return deny(401, "Connexion requise.");
  if (session.profile.role !== "admin") return deny(403, "Réservé aux administrateurs.");

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return deny(400, "Requête invalide.");

  const db = await createClient();
  const settings = await getEricSettings(db);
  if (!settings?.enabled) return deny(403, "Eric est désactivé dans l'administration.");
  if (!ericApiKeyConfigured()) return deny(503, "La clé GEMINI_API_KEY n'est pas configurée sur le serveur.");

  const [{ count: today, error: todayError }, { data: month, error: monthError }] = await Promise.all([
    // Written chat sessions never close and are not billed per minute: only voice counts.
    db.from("eric_sessions").select("id", { count: "exact", head: true }).eq("admin_id", session.user.id).eq("mode", "voice").gte("started_at", dayStartUtc()),
    db.from("eric_sessions").select("started_at, ended_at, max_minutes, estimated_cost_eur").eq("mode", "voice").gte("started_at", monthStartUtc()),
  ]);
  if (todayError || monthError) return deny(500, "Impossible de vérifier les quotas.");
  if ((today ?? 0) >= settings.max_sessions_per_day) return deny(429, `Limite de ${settings.max_sessions_per_day} sessions par jour atteinte.`);
  const costPerMinute = Number(settings.cost_per_minute_eur);
  const spent = monthlySpend(month ?? [], costPerMinute);
  if (!canAffordSession(spent, Number(settings.monthly_budget_eur), settings.max_session_minutes, costPerMinute)) {
    return deny(429, "Budget mensuel d'Eric atteint.");
  }

  const { data: row, error: insertError } = await db.from("eric_sessions").insert({
    admin_id: session.user.id,
    model: settings.model,
    page_path: body.data.path,
    max_minutes: settings.max_session_minutes,
  }).select("id").single();
  if (insertError || !row) return deny(500, "Impossible d'ouvrir la session.");

  try {
    const token = await createEricToken(settings, buildEricInstructions(settings, body.data, session.profile.first_name));
    return Response.json({
      token,
      sessionId: row.id,
      model: settings.model,
      maxMinutes: settings.max_session_minutes,
      showTranscript: settings.show_transcript,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[eric] Token creation failed.", error);
    // Nothing was spoken: close the session at zero cost so it does not eat the budget.
    await db.from("eric_sessions").update({ ended_at: new Date().toISOString(), duration_seconds: 0, estimated_cost_eur: 0, end_reason: "error" }).eq("id", row.id);
    return deny(502, "Gemini n'a pas pu ouvrir de session. Vérifiez la clé et le modèle dans les réglages d'Eric.");
  }
}
