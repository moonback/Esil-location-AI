import "server-only";

import { createSign } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { gscPeriods, parseSearchAnalytics, type GscPeriod } from "@/lib/seo/search-console";

/**
 * Read-only Search Console sync through a Google Cloud service account (no OAuth tokens to store).
 * The service account e-mail must be added as a user of the Search Console property.
 */
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const ROW_LIMIT = 25_000;
// shortcut: at most 4 API pages (100 000 rows) per sync; raise if the site outgrows it.
const MAX_PAGES = 4;

export function searchConsoleConfig() {
  const email = process.env.GSC_SERVICE_ACCOUNT_EMAIL?.trim();
  // Keys pasted into a single-line env var keep their line breaks as "\n".
  const privateKey = process.env.GSC_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  const siteUrl = process.env.GSC_SITE_URL?.trim();
  return email && privateKey && siteUrl ? { email, privateKey, siteUrl } : null;
}

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

async function accessToken(email: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${base64url(JSON.stringify({ iss: email, scope: SCOPE, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }))}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(privateKey);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${base64url(signature)}` }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({})) as { access_token?: string; error?: string };
  if (!response.ok || !payload.access_token) throw new Error(`Authentification Google refusée (${payload.error ?? response.status}). Vérifiez le compte de service.`);
  return payload.access_token;
}

export type SearchConsoleSyncResult = { ok: true; rows: number; period: GscPeriod } | { ok: false; error: string };

/** Upserts daily rows (date, page, query, device) — idempotent, safe to re-run. */
export async function syncSearchConsole(db: SupabaseClient<Database>): Promise<SearchConsoleSyncResult> {
  const config = searchConsoleConfig();
  if (!config) return { ok: false, error: "Search Console non configurée (GSC_SERVICE_ACCOUNT_EMAIL, GSC_SERVICE_ACCOUNT_PRIVATE_KEY, GSC_SITE_URL)." };
  try {
    const { current, previous } = gscPeriods();
    // Resume from the last *completed* sync (minus 3 days Google may revise), else both comparison windows.
    // Not max(date): the API sorts rows by clicks, so a partial sync can leave gaps behind the newest date.
    const { data: lastSync } = await db.from("seo_agent_events").select("metadata").eq("event_type", "search_console_sync_completed").order("created_at", { ascending: false }).limit(1).maybeSingle();
    const lastEnd = (lastSync?.metadata as { end?: unknown } | null)?.end;
    const refetchFrom = typeof lastEnd === "string" && /^\d{4}-\d{2}-\d{2}$/.test(lastEnd)
      ? new Date(Date.parse(lastEnd) - 3 * 86_400_000).toISOString().slice(0, 10)
      : previous.start;
    const period = { start: refetchFrom > previous.start ? refetchFrom : previous.start, end: current.end };
    if (period.start > period.end) return { ok: true, rows: 0, period };

    const token = await accessToken(config.email, config.privateKey);
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(config.siteUrl)}/searchAnalytics/query`;
    let rows = 0;
    for (let page = 0; page < MAX_PAGES; page++) {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: period.start, endDate: period.end, dimensions: ["date", "page", "query", "device"], rowLimit: ROW_LIMIT, startRow: page * ROW_LIMIT, dataState: "final" }),
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`Search Console a répondu HTTP ${response.status}${response.status === 403 ? " : le compte de service n'a pas accès à la propriété" : ""}.`);
      const batch = parseSearchAnalytics(await response.json());
      for (let i = 0; i < batch.length; i += 1000) {
        const { error } = await db.from("seo_search_console_daily").upsert(batch.slice(i, i + 1000).map((row) => ({ ...row, collected_at: new Date().toISOString() })), { onConflict: "date,page,query,device" });
        if (error) throw new Error(`Enregistrement Search Console impossible : ${error.message}`);
      }
      rows += batch.length;
      if (batch.length < ROW_LIMIT) {
        // Only a complete import moves the resume point forward.
        await db.from("seo_agent_events").insert({ event_type: "search_console_sync_completed", status: "success", message: `Search Console : ${rows} ligne(s) du ${period.start} au ${period.end}.`, metadata: { start: period.start, end: period.end, rows } });
        return { ok: true, rows, period };
      }
    }
    return { ok: false, error: `Import Search Console incomplet (plus de ${MAX_PAGES * ROW_LIMIT} lignes) : la période sera reprise au prochain passage.` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Synchronisation Search Console impossible." };
  }
}
