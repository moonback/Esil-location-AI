import { z } from "zod";
import { ericPublicPromptVersion, logEricPublicEvents } from "@/lib/eric/analytics";
import { getEricSettings } from "@/lib/eric/server";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** What the visitor did from the assistant: no id, no content, only the kind. */
const bodySchema = z.object({ kind: z.enum(["cart_add", "quote_click"]) });

// shortcut: in-memory, per server instance, like /api/eric/feedback; move to a shared store if abused.
const hits = new Map<string, number[]>();
function allow(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < 10 * 60_000);
  if (recent.length >= 60) return false;
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [...recent, now]);
  return true;
}

/** Conversions from the public assistant (cart adds, quote-form clicks), counted per prompt version for Admin › IA › Performance. */
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(publicEnv.siteUrl).origin) return new Response(null, { status: 403 });
  // x-real-ip is set by the proxy; the first x-forwarded-for value can be forged by the client.
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  if (!allow(ip)) return new Response(null, { status: 429 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const db = createAdminClient();
  const settings = db ? await getEricSettings(db) : null;
  if (!settings?.enabled || !settings.show_on_site) return new Response(null, { status: 204 });
  await logEricPublicEvents([{ kind: parsed.data.kind, prompt_version: ericPublicPromptVersion(settings) }]);
  return new Response(null, { status: 204 });
}
