import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { ericPublicPromptVersion } from "@/lib/eric/analytics";
import { getEricSettings } from "@/lib/eric/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  messageId: z.uuid(),
  // null withdraws the vote.
  vote: z.enum(["up", "down"]).nullable(),
  answer: z.string().trim().min(1).max(8000),
  pathname: z.string().min(1).max(300).startsWith("/").refine((path) => !path.includes("?") && !path.includes("#")),
});

// shortcut: in-memory, per server instance (reset on cold start, not shared between instances), like /api/eric/public; move to a shared store if abused.
const hits = new Map<string, number[]>();
function allowVote(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < 10 * 60_000);
  if (recent.length >= 60) return false;
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [...recent, now]);
  return true;
}

/** Visitors' 👍/👎 on the public assistant's answers. Only the assistant's answer is stored, never what the visitor wrote. */
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(publicEnv.siteUrl).origin) return new Response(null, { status: 403 });
  // x-real-ip is set by the proxy; the first x-forwarded-for value can be forged by the client.
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  if (!allowVote(ip)) return new Response(null, { status: 429 });

  const body = await request.text().catch(() => "");
  if (body.length > 20_000) return new Response(null, { status: 413 });
  let raw: unknown;
  try { raw = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return new Response(null, { status: 400 });
  const { messageId, vote, answer, pathname } = parsed.data;

  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503 });
  let error;
  if (!vote) ({ error } = await db.from("eric_answer_feedback").delete().eq("message_id", messageId));
  else {
    const row = { message_id: messageId, vote, answer, pathname, updated_at: new Date().toISOString() };
    // shortcut: the version live when the vote arrives, not when the answer was written (they differ only for votes cast across a deploy).
    const settings = await getEricSettings(db);
    // Untyped insert: prompt_version comes with migration 057, after the generated types.
    const versioned = settings ? { ...row, prompt_version: ericPublicPromptVersion(settings) } as typeof row : row;
    ({ error } = await db.from("eric_answer_feedback").upsert(versioned, { onConflict: "message_id" }));
    // Before migration 057 the column does not exist: keep the vote without it.
    if (error && versioned !== row && /prompt_version/.test(error.message)) ({ error } = await db.from("eric_answer_feedback").upsert(row, { onConflict: "message_id" }));
  }
  if (error) {
    console.error("[eric-feedback] Unable to save the vote.", error.message);
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
