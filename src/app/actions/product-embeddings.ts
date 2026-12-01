"use server";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildProductEmbeddingDocument } from "@/lib/products/product-document";
import { DEFAULT_PRODUCT_EMBEDDING_MODEL, embedProductDocument } from "@/lib/products/embeddings";
import { listOpenRouterEmbeddingModels, type OpenRouterEmbeddingModel } from "@/lib/products/openrouter-embeddings";

const BATCH_SIZE = 8;

type IndexResult = {
  processed: number;
  failed: number;
  remaining: number;
  errors: string[];
};

export async function getProductEmbeddingModels(): Promise<{
  ok: boolean;
  models: OpenRouterEmbeddingModel[];
  error?: string;
}> {
  await requireAdmin();
  try {
    return { ok: true, models: await listOpenRouterEmbeddingModels() };
  } catch (cause) {
    return {
      ok: false,
      models: [],
      error: cause instanceof Error ? cause.message : "Impossible de charger les modèles OpenRouter.",
    };
  }
}

export async function saveProductEmbeddingModel(modelId: string): Promise<{
  ok: boolean;
  pending?: number;
  error?: string;
}> {
  await requireAdmin();
  if (typeof modelId !== "string" || modelId.length > 200) {
    return { ok: false, error: "Identifiant de modèle invalide." };
  }

  try {
    const models = await listOpenRouterEmbeddingModels();
    if (!models.some((model) => model.id === modelId)) {
      return { ok: false, error: "Ce modèle n'est pas disponible dans le catalogue OpenRouter des embeddings." };
    }

    // Validate the model and its support for the database's fixed 768 dimensions
    // before changing the active configuration or clearing the current index.
    await embedProductDocument("Validation du modèle d'embedding pour le catalogue de location.", modelId);

    const db = await createClient();
    const client = db as unknown as SupabaseClient;
    const { data, error } = await client.rpc("set_product_embedding_model", { p_model_id: modelId });
    if (error) {
      const diagnostic = [
        error.code ? `code ${error.code}` : null,
        error.message,
        error.details,
        error.hint ? `Indice : ${error.hint}` : null,
      ].filter(Boolean).join(" — ");
      return {
        ok: false,
        error: `Échec de l'enregistrement dans Supabase : ${diagnostic}. Vérifiez la fonction SQL set_product_embedding_model et ses droits.`,
      };
    }
    return { ok: true, pending: Number(data ?? 0) };
  } catch (cause) {
    return {
      ok: false,
      error: cause instanceof Error ? cause.message : "Impossible de valider ce modèle OpenRouter.",
    };
  }
}

export async function processProductEmbeddingBatch(): Promise<{ ok: boolean; data?: IndexResult; error?: string }> {
  await requireAdmin();
  if (!process.env.OPENROUTER_API_KEY) return { ok: false, error: "OPENROUTER_API_KEY n'est pas configurée sur le serveur." };

  const db = await createClient();
  const client = db as unknown as SupabaseClient;
  const { data: settings, error: settingsError } = await client
    .from("product_embedding_settings")
    .select("model_id")
    .eq("id", 1)
    .maybeSingle();
  if (settingsError || !settings?.model_id) {
    return { ok: false, error: "Modèle OpenRouter introuvable. Vérifiez que la migration 20261201000024 est appliquée." };
  }
  const model = settings.model_id as string;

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
      const embedding = await embedProductDocument(document, model);
      const contentHash = createHash("sha256").update(document).digest("hex");
      const { error: saveError } = await client.from("product_embeddings").upsert({
        product_id: product.id,
        content_hash: contentHash,
        embedding_model: model,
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
  const [products, indexed, jobs, settings] = await Promise.all([
    db.from("products").select("id", { count: "exact", head: true }),
    db.from("product_embeddings").select("product_id", { count: "exact", head: true }),
    db.from("product_embedding_jobs").select("product_id", { count: "exact", head: true }),
    db.from("product_embedding_settings").select("model_id").eq("id", 1).maybeSingle(),
  ]);
  return {
    products: products.count ?? 0,
    indexed: indexed.count ?? 0,
    pending: jobs.count ?? 0,
    model: settings.data?.model_id ?? DEFAULT_PRODUCT_EMBEDDING_MODEL,
    available: !products.error && !indexed.error && !jobs.error && !settings.error,
  };
}

/** Requeue every product for an explicit full rebuild (for document changes). */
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
