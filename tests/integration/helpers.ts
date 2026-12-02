import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addDays, format } from "date-fns";
import pg from "pg";
import type { Database } from "@/types/database";

export type Client = SupabaseClient<Database>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !publishableKey || !secretKey) {
  throw new Error("Integration tests need a running local Supabase and .env.local (see README).");
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const service: Client = createClient<Database>(url, secretKey, noSession);

export function anonClient(): Client {
  return createClient<Database>(url!, publishableKey!, noSession);
}

/** Direct Postgres session on the local stack (global-setup refuses any non-local Supabase). */
export async function pgClient(): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres" });
  await client.connect();
  return client;
}

export function isoDate(offsetDays: number): string {
  return format(addDays(new Date(), offsetDays), "yyyy-MM-dd");
}

export const uid = () => crypto.randomUUID().slice(0, 8);

export async function createUser(role: "customer" | "admin" = "customer") {
  const email = `test-${uid()}@example.com`;
  const password = `Pw-${crypto.randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: "Test", last_name: role },
  });
  if (error || !data.user) throw error ?? new Error("user not created");
  if (role === "admin") {
    const { error: e } = await service.from("profiles").update({ role: "admin" }).eq("id", data.user.id);
    if (e) throw e;
  }
  const client = anonClient();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, email, client };
}

export async function createProduct(stock: number, opts: { active?: boolean; priceCents?: number } = {}) {
  const { data: category } = await service.from("categories").select("id").limit(1).single();
  const slug = `test-produit-${uid()}`;
  const { data, error } = await service
    .from("products")
    .insert({
      category_id: category!.id,
      name: `Produit ${slug}`,
      slug,
      daily_price_cents: opts.priceCents ?? 1000,
      stock_quantity: stock,
      is_active: opts.active ?? true,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export function requestPayload(
  items: { product_id: string; quantity: number }[],
  start: string,
  end: string,
  email = `client-${uid()}@example.com`,
) {
  return {
    p_first_name: "Camille",
    p_last_name: "Martin",
    p_email: email,
    p_phone: "0600000000",
    p_event_type: "Mariage",
    p_event_address: "1 rue de l'Exemple, 75000 Paris",
    p_delivery_address: "",
    p_start_date: start,
    p_end_date: end,
    p_comment: "",
    p_items: items,
  };
}

export async function submitRequest(
  client: Client,
  items: { product_id: string; quantity: number }[],
  start: string,
  end: string,
) {
  const { data, error } = await client.rpc("submit_quote_request", requestPayload(items, start, end));
  if (error) throw error;
  return data as { id: string; request_number: string; estimated_total_cents: number };
}

/** Request → draft quote → sent → accepted through the customer token. */
export async function acceptedQuote(admin: Client, productId: string, quantity: number, start: string, end: string) {
  const request = await submitRequest(anonClient(), [{ product_id: productId, quantity }], start, end);
  const { data: quote, error } = await admin
    .from("quotes")
    .insert({ quote_request_id: request.id, valid_until: isoDate(30), start_date: start, end_date: end })
    .select()
    .single();
  if (error) throw error;
  const { error: lineError } = await admin.from("quote_items_pricing").insert({
    quote_id: quote.id,
    product_id: productId,
    label: "Ligne",
    quantity,
    unit_price_cents: 1000,
    days: 1,
  });
  if (lineError) throw lineError;
  const { error: sendError } = await admin.from("quotes").update({ status: "sent" }).eq("id", quote.id);
  if (sendError) throw sendError;
  const { error: acceptError } = await anonClient().rpc("respond_to_quote", {
    p_token: quote.public_token,
    p_accept: true,
  });
  if (acceptError) throw acceptError;
  return quote;
}
