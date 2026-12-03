import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadEricPublicMarkdownPrompt } from "@/lib/eric/prompts";
import type { EricSettings } from "@/lib/eric/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Short id of what shapes the public answers (Markdown prompt, admin preferences, model): changes with every prompt deploy or setting change. */
export function ericPublicPromptVersion(settings: EricSettings): string {
  return createHash("sha256")
    .update([loadEricPublicMarkdownPrompt(), settings.public_instructions ?? "", settings.public_chat_model || settings.chat_model].join("\n"))
    .digest("hex")
    .slice(0, 8);
}

export type EricPublicEvent = { kind: "turn" | "search" | "cart_add" | "quote_click"; prompt_version: string; query?: string | null; relevance?: number | null };

/** Best-effort: analytics never block or fail a visitor's request (also before migration 057 is applied). */
export async function logEricPublicEvents(events: EricPublicEvent[]): Promise<void> {
  if (!events.length) return;
  // Untyped: the table comes with migration 057, after the generated types.
  const db = createAdminClient() as unknown as SupabaseClient | null;
  if (!db) return;
  const { error } = await db.from("eric_public_events").insert(events.map((event) => ({ ...event, query: event.query?.slice(0, 80) ?? null })));
  if (error) console.warn("[eric-analytics] Event not saved.", error.message);
}
