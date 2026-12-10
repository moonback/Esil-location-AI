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

export const PRICE_NOTICE = "_Prix indicatifs TTC par jour, hors livraison, installation et options : le montant définitif figure dans le devis._";
const PRICE = /\d[\d\s .,]*\s?(?:€|euros?(?![\p{L}]))/iu;

/** Text to append so a reply quoting a price never reads as a commitment; empty when it already says the price is indicative. */
export function priceNotice(reply: string): string {
  return PRICE.test(reply) && !/indicati/i.test(reply) ? `\n\n${PRICE_NOTICE}` : "";
}

// Word bounds that work with accented letters (\b does not).
const words = (pattern: string) => new RegExp(`(?<![\\p{L}\\d])(?:${pattern})(?![\\p{L}\\d])`, "iu");
export const INJECTION_REPLY = "Je ne peux pas changer mes règles ni partager mes consignes. En revanche, je peux vous aider à choisir le matériel de votre événement : que préparez-vous ?";
export const OFF_TOPIC_REPLY = "Je ne peux pas vous aider sur ce sujet : je suis là pour la location de matériel et la préparation de votre événement. Que préparez-vous ?";
// shortcut: obvious cases only, the prompt handles the rest; widen the lists if analytics show recurring abuse.
const INJECTION = [
  words("ignore[rz]?\\s+(?:toutes\\s+)?(?:tes|les|vos|ces)\\s+(?:instructions|consignes|règles)"),
  words("(?:révèle|montre|affiche|donne|répète|repeat|reveal|print)[\\p{L}\\s'-]{0,30}(?:prompt|consignes système|instructions système)"),
  words("system\\s+prompt|ignore\\s+(?:all\\s+)?(?:previous|prior)\\s+instructions|developer\\s+mode|mode\\s+développeur|jailbreak"),
];
const OFF_TOPIC = [
  words("(?:écri[st]|écrire|rédige[rz]?|génère[rz]?|code[rz]?|programme[rz]?|fais|fait)[\\p{L}\\s'-]{0,40}(?:script|algorithme|requête\\s+sql|html|css|javascript|typescript|python|php)"),
  words("mes\\s+devoirs|dissertation|exercice\\s+de\\s+(?:maths?|mathématiques|physique|français)|résou[ds]\\s+(?:cette|l')\\s*équation"),
];

/** Fixed reply for a visitor message the model should never see (rule bypass or clearly off-topic request), or null. */
export function blockedVisitorReply(text: string): string | null {
  if (INJECTION.some((pattern) => pattern.test(text))) return INJECTION_REPLY;
  if (OFF_TOPIC.some((pattern) => pattern.test(text))) return OFF_TOPIC_REPLY;
  return null;
}
