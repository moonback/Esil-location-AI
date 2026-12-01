export type ProductDocumentInput = {
  name: string;
  slug: string;
  short_description?: string | null;
  description?: string | null;
  features?: unknown;
  category_name?: string | null;
};

function flatten(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(flatten).filter(Boolean).join("; ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("label" in record && "value" in record) return `${flatten(record.label)}: ${flatten(record.value)}`;
    return Object.entries(record)
      .map(([key, item]) => `${key}: ${flatten(item)}`)
      .filter((part) => !part.endsWith(": "))
      .join("; ");
  }
  return "";
}

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

/** Stable, French-language document used to embed a product's meaning and use cases. */
export function buildProductEmbeddingDocument(product: ProductDocumentInput): string {
  const features = flatten(product.features);
  return [
    `Produit : ${clean(product.name)}`,
    `Référence : ${clean(product.slug)}`,
    product.category_name ? `Catégorie : ${clean(product.category_name)}` : "",
    product.short_description ? `Résumé : ${clean(product.short_description)}` : "",
    product.description ? `Description : ${clean(product.description)}` : "",
    features ? `Caractéristiques et spécifications : ${features}` : "",
    "Contexte : matériel proposé à la location pour événements, réceptions, mariages, soirées, concerts et événements professionnels.",
  ].filter(Boolean).join("\n").slice(0, 9000);
}
