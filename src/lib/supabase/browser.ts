import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

/** Browser client uses the signed-in admin session; Storage RLS still enforces admin-only writes. */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}