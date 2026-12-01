import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { QuotePdfData } from "@/lib/pdf/quote-pdf";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

const COMPANY_FIELDS =
  "company_name, logo_url, address, postal_code, city, phone, email, siret, vat_number, quote_footer, theme, quote_pdf, rental_terms";

/** Quote by secret token (customers and guests). Drafts are never returned. */
export async function loadQuoteByToken(client: Client, token: string): Promise<QuotePdfData | null> {
  const [{ data }, { data: company }] = await Promise.all([
    client.rpc("get_quote_by_token", { p_token: token }),
    client.from("company_settings").select(COMPANY_FIELDS).eq("id", 1).single(),
  ]);
  if (!data || !company) return null;
  const doc = data as unknown as Omit<QuotePdfData, "company"> & { quote: QuotePdfData["quote"] & { id: string; status: string; public_token: string } };
  return { ...doc, company };
}

/** Quote by id through RLS (admins: any quote, customers: their own non-draft quotes). */
export async function loadQuoteById(client: Client, id: string) {
  const { data: quote } = await client
    .from("quotes")
    .select("*, quote_items_pricing(*), quote_requests(request_number, first_name, last_name, email, phone, event_type, event_address, delivery_mode, delivery_address)")
    .eq("id", id)
    .order("sort_order", { referencedTable: "quote_items_pricing" })
    .maybeSingle();
  const { data: company } = await client.from("company_settings").select(COMPANY_FIELDS).eq("id", 1).single();
  if (!quote || !quote.quote_requests || !company) return null;
  const pdf: QuotePdfData = {
    quote,
    items: quote.quote_items_pricing.map((l) => ({ ...l, line_total_cents: l.line_total_cents ?? 0 })),
    client: quote.quote_requests,
    company,
  };
  return { quote, pdf };
}
