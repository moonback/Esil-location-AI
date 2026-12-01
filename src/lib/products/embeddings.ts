import "server-only";

import { createProductEmbedding, DEFAULT_PRODUCT_EMBEDDING_MODEL, PRODUCT_EMBEDDING_DIMENSIONS } from "@/lib/products/openrouter-embeddings";

export { DEFAULT_PRODUCT_EMBEDDING_MODEL, PRODUCT_EMBEDDING_DIMENSIONS };

export function embedProductDocument(text: string, model = DEFAULT_PRODUCT_EMBEDDING_MODEL): Promise<number[]> {
  return createProductEmbedding(text, model);
}

export function embedProductQuery(text: string, model = DEFAULT_PRODUCT_EMBEDDING_MODEL): Promise<number[]> {
  return createProductEmbedding(text, model);
}
