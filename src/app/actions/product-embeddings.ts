"use server";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildProductEmbeddingDocument } from "@/lib/products/product-document";
import { embedProductDocument, PRODUCT_EMBEDDING_MODEL } from "@/lib/products/embeddings";

const BATCH_SIZE = 8;

type IndexResult = {
  processed: number;
  failed: number;
  remaining: number;
  errors: string[];
};

export async function processProductEmbeddingBatch(): Promise<{ ok: boolean; data?: IndexResult; error?: string }> {
  await requireAdmin();
  if (!process.env.GEMINI_API_KEY) return { ok: false, error: "GEMINI_API_KEY n'est pas configurée sur le serveur." };

  const db = await createClient();
  const client = db as unknown as SupabaseClient;
  const { data: jobs, error: jobsError } = await client
    .from("product_embedding_jobs")
    .select("product_id,attempts,queued_at")
    .order("queued_at", { ascending: true })
    .limit(BATCH_SIZE);

  if (jobsError) return { ok: false, error: "Impossible de lire la file d'indexation. Vérifiez la migration vectorielle." };
  if (!jobs?.length) return { ok: true, data: { processed: 0, failed: 0, remaining: 0, errors: [] } };

  let processed = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const job of jobs as Array<{ product_id: string; attempts: number; queued_at: string }>) {
    try {
      const { data: product, error: productError } = await db
        .from("products")
        .select("id,name,slug,short_description,description,features,categories(name)")
        .eq("id", job.product_id)
        .maybeSingle();
      if (productError) throw productError;
      if (!product) {
        await client.from("product_embedding_jobs").delete().eq("product_id", job.product_id).eq("queued_at", job.queued_at);
        continue;
      }

      const category = product.categories;
      const categoryName = Array.isArray(category) ? category[0]?.name : category?.name;
      const document = buildProductEmbeddingDocument({
        name: product.name,
        slug: product.slug,
        short_description: product.short_description,
        description: product.description,
        features: product.features,
        category_name: categoryName ?? null,
      });
      const embedding = await embedProductDocument(document);
      const contentHash = createHash("sha256").update(document).digest("hex");
      const { error: saveError } = await client.from("product_embeddings").upsert({
        product_id: product.id,
        content_hash: contentHash,
        embedding_model: PRODUCT_EMBEDDING_MODEL,
        embedding: `[${embedding.join(",")}]`,
        updated_at: new Date().toISOString(),
      }, { onConflict: "product_id" });
      if (saveError) throw saveError;

      const { error: deleteError } = await client.from("product_embedding_jobs").delete().eq("product_id", product.id).eq("queued_at", job.queued_at);
      if (deleteError) throw deleteError;
      processed++;
    } catch (cause) {
      failed++;
      const message = cause instanceof Error ? cause.message.slice(0, 300) : "Erreur inconnue";
      errors.push(message);
      await client.from("product_embedding_jobs").update({
        attempts: job.attempts + 1,
        last_error: message,
      }).eq("product_id", job.product_id);
    }
  }

  const { count, error: countError } = await client
    .from("product_embedding_jobs")
    .select("product_id", { count: "exact", head: true });
  if (countError) return { ok: false, error: "Traitement terminé, mais impossible de compter les tâches restantes." };
  return { ok: true, data: { processed, failed, remaining: count ?? 0, errors } };
}

export async function getProductEmbeddingStats() {
  await requireAdmin();
  const db = (await createClient()) as unknown as SupabaseClient;
  const [products, indexed, jobs] = await Promise.all([
    db.from("products").select("id", { count: "exact", head: true }),
    db.from("product_embeddings").select("product_id", { count: "exact", head: true }),
    db.from("product_embedding_jobs").select("product_id", { count: "exact", head: true }),
  ]);
  return {
    products: products.count ?? 0,
    indexed: indexed.count ?? 0,
    pending: jobs.count ?? 0,
    available: !products.error && !indexed.error && !jobs.error,
  };
}


/** Requeue every product for an explicit full rebuild (for model or document changes). */
export async function queueAllProductEmbeddings(): Promise<{ ok: boolean; pending?: number; error?: string }> {
  await requireAdmin();
  const db = await createClient();
  const client = db as unknown as SupabaseClient;
  const { data: products, error: productsError } = await db.from("products").select("id");
  if (productsError) return { ok: false, error: "Impossible de lire le catalogue produits." };
  const rows = (products ?? []).map((product) => ({
    product_id: product.id,
    queued_at: new Date().toISOString(),
    attempts: 0,
    last_error: null,
  }));
  for (let offset = 0; offset < rows.length; offset += 500) {
    const { error } = await client.from("product_embedding_jobs").upsert(rows.slice(offset, offset + 500), { onConflict: "product_id" });
    if (error) return { ok: false, error: "Impossible de reconstruire la file de vectorisation." };
  }
  return { ok: true, pending: rows.length };
}
