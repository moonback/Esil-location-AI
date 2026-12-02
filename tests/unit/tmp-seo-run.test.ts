import { expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

// Throwaway diagnostic: runs a real SEO audit against the configured database.
test("seo audit run", async () => {
  const { executeSeoAudit } = await import("@/lib/seo/run-audit");
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const db = createAdminClient()!;
  const result = await executeSeoAudit(db, "manual");
  const { data } = await db.from("seo_runs").select("status, error_message, products_audited").order("created_at", { ascending: false }).limit(1);
  console.log("SEO_RESULT", JSON.stringify({ result, run: data }));
  expect(result.ok).toBe(true);
}, 170_000);
