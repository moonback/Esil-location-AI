import "server-only";

export const PRODUCT_EMBEDDING_DIMENSIONS = 768;
export const DEFAULT_PRODUCT_EMBEDDING_MODEL = "openai/text-embedding-3-small";

export type OpenRouterEmbeddingModel = {
  id: string;
  name: string;
  context_length: number | null;
  prompt_price: number | null;
};

type OpenRouterModelResponse = {
  data?: Array<{
    id?: string;
    name?: string;
    context_length?: number;
    architecture?: {
      input_modalities?: string[];
      output_modalities?: string[];
    };
    pricing?: { prompt?: string };
  }>;
};

function apiKey(): string {
  const value = process.env.OPENROUTER_API_KEY;
  if (!value) throw new Error("OPENROUTER_API_KEY manquante : configurez la clé OpenRouter côté serveur.");
  return value;
}

export async function listOpenRouterEmbeddingModels(): Promise<OpenRouterEmbeddingModel[]> {
  const response = await fetch("https://openrouter.ai/api/v1/embeddings/models", {
    headers: { Authorization: `Bearer ${apiKey()}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`OpenRouter n'a pas pu fournir les modèles d'embeddings (HTTP ${response.status}).`);
  const payload = (await response.json()) as OpenRouterModelResponse;
  return (payload.data ?? [])
    .filter((model) =>
      typeof model.id === "string" &&
      (model.architecture?.output_modalities ?? []).includes("embeddings") &&
      (model.architecture?.input_modalities ?? []).includes("text"),
    )
    .map((model) => ({
      id: model.id!,
      name: model.name || model.id!,
      context_length: typeof model.context_length === "number" ? model.context_length : null,
      prompt_price: model.pricing?.prompt && Number.isFinite(Number(model.pricing.prompt))
        ? Number(model.pricing.prompt)
        : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createProductEmbedding(text: string, model: string): Promise<number[]> {
  const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: text,
      dimensions: PRODUCT_EMBEDDING_DIMENSIONS,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(45_000),
  });

  const payload = await response.json() as {
    data?: Array<{ embedding?: number[] }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(payload.error?.message || `OpenRouter a refusé la génération d'embedding (HTTP ${response.status}).`);
  }
  const values = payload.data?.[0]?.embedding;
  if (!Array.isArray(values) || values.length !== PRODUCT_EMBEDDING_DIMENSIONS || !values.every(Number.isFinite)) {
    throw new Error(`Le modèle ${model} ne renvoie pas un vecteur valide de ${PRODUCT_EMBEDDING_DIMENSIONS} dimensions. Choisissez un autre modèle compatible.`);
  }
  return values;
}
