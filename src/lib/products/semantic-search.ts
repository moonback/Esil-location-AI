import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { embedProductQuery } from "@/lib/products/embeddings";

type Db = SupabaseClient<Database>;

export function productContentHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export async function searchProductsSemantically(db: Db, query: string, limit = 6) {
  const vector = await embedProductQuery(query);
  const client = db as unknown as SupabaseClient<any>;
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
