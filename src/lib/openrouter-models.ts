import "server-only";

export type OpenRouterModelOption = { id: string; name: string };
export type OpenRouterModelCatalog = { models: OpenRouterModelOption[]; freeIds: Set<string>; imageModels: OpenRouterModelOption[]; toolModels: OpenRouterModelOption[] };

/** OpenRouter's public model list (cached one hour); empty when the catalogue cannot be reached. */
export async function getOpenRouterModels(): Promise<OpenRouterModelCatalog> {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/models", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 3600 },
    });
    if (!response.ok) return { models: [], freeIds: new Set(), imageModels: [], toolModels: [] };
    const payload = await response.json() as { data?: { id?: string; name?: string; pricing?: Record<string, unknown>; architecture?: { output_modalities?: string[] }; supported_parameters?: string[] }[] };
    const all = (payload.data ?? []).filter((model): model is { id: string; name: string; pricing?: Record<string, unknown>; architecture?: { output_modalities?: string[] }; supported_parameters?: string[] } => Boolean(model.id && model.name));
    // Same rule as the audit runner: free when every catalogue price is zero.
    const freeIds = new Set(all.filter((model) => model.pricing && ["prompt", "completion", "request", "internal_reasoning"].every((key) => Number(model.pricing?.[key] ?? 0) === 0)).map((model) => model.id));
    return {
      models: all.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "fr")).slice(0, 500),
      freeIds,
      // Models that can return images (used for article covers).
      imageModels: all.filter((model) => model.architecture?.output_modalities?.includes("image")).map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "fr")),
      // Models that accept function calling (needed by the written chat's tools).
      toolModels: all.filter((model) => model.supported_parameters?.includes("tools")).map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "fr")),
    };
  } catch {
    return { models: [], freeIds: new Set(), imageModels: [], toolModels: [] };
  }
}
