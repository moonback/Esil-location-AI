import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { DEFAULT_PRODUCT_EMBEDDING_MODEL, embedProductQuery } from "@/lib/products/embeddings";

type Db = SupabaseClient<Database>;

export function productContentHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export async function searchProductsSemantically(db: Db, query: string, limit = 6) {
  const client = db as unknown as SupabaseClient;
  // Visitors cannot read the settings table: the RPC (migration 054) exposes the model id; the direct read covers admins until it is applied.
  const viaRpc = await client.rpc("product_embedding_model");
  const settings = viaRpc.error
    ? await client.from("product_embedding_settings").select("model_id").eq("id", 1).maybeSingle()
    : { data: { model_id: viaRpc.data as string | null }, error: null };
  if (settings.error) throw new Error("Impossible de lire le modèle de vectorisation configuré.");
  const model = settings.data?.model_id || DEFAULT_PRODUCT_EMBEDDING_MODEL;
  const vector = await embedProductQuery(query, model);
  const { data, error } = await client.rpc("search_products_semantic", {
    p_query: query,
    p_embedding: `[${vector.join(",")}]`,
    p_limit: limit,
  });
  if (error) throw new Error("La recherche vectorielle du catalogue a échoué.");
  return (data ?? []) as Array<{
    id: string;
    name: string;
    slug: string;
    short_description: string | null;
    description: string | null;
    features: unknown;
    daily_price_cents: number;
    stock_quantity: number;
    is_active: boolean;
    category_name: string;
    similarity: number;
    text_rank: number;
    relevance: number;
  }>;
}
