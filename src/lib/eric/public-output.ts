/** Fields the public model never sees: stock figures (it cannot quote what it does not have) and the visibility flag. */
const HIDDEN_KEYS = new Set(["stock", "stockTotal", "disponibles", "visibleSurLeSite"]);
// RLS already hides inactive products from visitors, but an admin trying the public chat reads them under their own session.
const hidden = (value: unknown) => !!value && typeof value === "object" && (value as { visibleSurLeSite?: unknown }).visibleSurLeSite === false;

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((item) => !hidden(item)).map(strip);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !HIDDEN_KEYS.has(key)).map(([key, item]) => [key, strip(item)]));
}

const quantity = (value: unknown) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 1;
};
const statut = (available: number, wanted: number) => available >= wanted
  ? "disponible à vos dates"
  : available > 0 ? "la quantité souhaitée n'est pas disponible en totalité à ces dates" : "indisponible à ces dates";

/** A tool result as shown to the visitor-facing model: availability becomes one of the three allowed phrasings. */
export function visitorToolOutput(name: string, args: unknown, output: Record<string, unknown>): Record<string, unknown> {
  if (hidden(output)) return { erreur: "Produit introuvable." };
  if (name === "disponibilite" && typeof output.disponibles === "number") {
    const wanted = quantity((args as { quantite?: unknown } | null)?.quantite);
    return { produit: output.produit, du: output.du, au: output.au, quantiteDemandee: wanted, statut: statut(output.disponibles, wanted) };
  }
  if (name === "disponibilite" && Array.isArray(output.produits)) {
    return {
      du: output.du, au: output.au,
      produits: (output.produits as Record<string, unknown>[]).map((item) => typeof item.disponibles === "number"
        ? { produit: item.produit, slug: item.slug, quantiteDemandee: quantity(item.quantiteDemandee), statut: statut(item.disponibles, quantity(item.quantiteDemandee)) }
        : strip(item)),
    };
  }
  return strip(output) as Record<string, unknown>;
}
