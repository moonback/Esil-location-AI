/** Fields the public model never sees: stock figures (it cannot quote what it does not have) and the visibility flag. */
const HIDDEN_KEYS = new Set(["stock", "stockTotal", "disponibles", "visibleSurLeSite"]);
// RLS already hides inactive products from visitors, but an admin trying the public chat reads them under their own session.
const hidden = (value: unknown) => !!value && typeof value === "object" && (value as { visibleSurLeSite?: unknown }).visibleSurLeSite === false;

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((item) => !hidden(item)).map(strip);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !HIDDEN_KEYS.has(key)).map(([key, item]) => [key, strip(item)]));
}

/** A tool result as shown to the visitor-facing model: availability becomes one of the three allowed phrasings. */
export function visitorToolOutput(name: string, args: unknown, output: Record<string, unknown>): Record<string, unknown> {
  if (hidden(output)) return { erreur: "Produit introuvable." };
  if (name === "disponibilite" && typeof output.disponibles === "number") {
    const raw = Number((args as { quantite?: unknown } | null)?.quantite);
    const wanted = Number.isInteger(raw) && raw > 0 ? raw : 1;
    const statut = output.disponibles >= wanted
      ? "disponible à vos dates"
      : output.disponibles > 0 ? "la quantité souhaitée n'est pas disponible en totalité à ces dates" : "indisponible à ces dates";
    return { produit: output.produit, du: output.du, au: output.au, quantiteDemandee: wanted, statut };
  }
  return strip(output) as Record<string, unknown>;
}
