import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export const getSettings = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("company_settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return data;
});

export type CompanySettings = Awaited<ReturnType<typeof getSettings>>;

export function companyAddress(s: CompanySettings): string {
  return [s.address, [s.postal_code, s.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}
