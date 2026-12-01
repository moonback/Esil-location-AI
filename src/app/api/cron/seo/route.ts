import { timingSafeEqual } from "node:crypto";
import { runSeoAuditSystem } from "@/lib/seo/run-audit";
import { searchConsoleConfig, syncSearchConsole } from "@/lib/seo/search-console-sync";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!expected || !supplied) return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const result = await runSeoAuditSystem();
  // Search Console is optional and independent: its failure never fails the audit.
  const db = searchConsoleConfig() ? createAdminClient() : null;
  const searchConsole = db ? await syncSearchConsole(db) : { ok: false, error: "Search Console non configurée." };
  if (db && !searchConsole.ok) {
    await db.from("seo_agent_events").insert({ event_type: "search_console_sync_failed", status: "warning", message: searchConsole.error.slice(0, 2000) });
  }
  return Response.json({ ...result, searchConsole }, { status: result.ok ? 200 : 500 });
}
