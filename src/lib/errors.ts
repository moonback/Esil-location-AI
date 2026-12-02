import type { ZodError } from "zod";

export type ActionResult<T = void> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const KNOWN: Record<string, string> = {
  STOCK_CONFLICT: "Stock insuffisant sur la période",
  INVALID_QUANTITY: "Quantité indisponible",
  PRODUCT_UNAVAILABLE: "Un produit de votre panier n'est plus disponible.",
  PRODUCT_NOT_FOUND: "Produit introuvable.",
  INVALID_DATES: "Dates de location invalides",
  EMPTY_CART: "Votre panier est vide.",
  TOO_MANY_ITEMS: "Trop de produits dans une même demande.",
  QUOTE_NOT_FOUND: "Devis introuvable.",
  REQUEST_NOT_FOUND: "Demande introuvable.",
  QUOTE_NOT_PENDING: "Ce devis a déjà reçu une réponse.",
  QUOTE_EXPIRED: "Ce devis a expiré. Contactez-nous pour une nouvelle proposition.",
  QUOTE_NOT_ACCEPTED: "Le devis doit être accepté par le client avant de confirmer la location.",
  QUOTE_LOCKED: "Devis verrouillé",
  QUOTE_HAS_RENTAL: "Ce devis a une location active",
  RENTAL_EXISTS: "Une location existe déjà pour ce devis.",
  RENTAL_LOCKED: "Location verrouillée",
  NO_ITEMS: "Le devis ne contient aucun produit du catalogue.",
  INVALID_TRANSITION: "Changement de statut non autorisé",
  FORBIDDEN: "Action non autorisée.",
  CATEGORY_CYCLE: "Une catégorie ne peut pas être rangée dans l'une de ses sous-catégories.",
  CATEGORY_TOO_DEEP: "Trois niveaux de catégories au maximum (ex. Mobilier › Lounge › Canapés).",
  TOO_MANY_REQUESTS: "Vous avez déjà envoyé plusieurs demandes récemment. Réessayez dans une heure ou contactez-nous.",
  TOO_MANY_MESSAGES: "Vous avez déjà envoyé plusieurs messages. Réessayez dans une heure.",
};

/** Turns a Supabase/Postgres error into a message safe to show to the user. */
export function toUserMessage(error: { message?: string; code?: string } | null | undefined): string {
  const raw = error?.message ?? "";
  const code = Object.keys(KNOWN).find((key) => raw.startsWith(key));
  if (code) {
    const detail = raw.slice(code.length).replace(/^:\s*/, "").trim();
    return detail ? `${KNOWN[code]} : ${detail}` : KNOWN[code];
  }
  if (raw.includes("quotes_total_check")) return "La remise ne peut pas dépasser le total du devis.";
  if (error?.code === "23505") return "Cette valeur existe déjà (identifiant ou slug en double).";
  if (error?.code === "23503") return "Élément utilisé ailleurs : suppression impossible. Désactivez-le plutôt.";
  if (error?.code === "42501") return KNOWN.FORBIDDEN;
  console.error("[unexpected error]", error);
  return "Une erreur est survenue. Veuillez réessayer.";
}

export function fail(error: { message?: string; code?: string } | null | undefined): { ok: false; error: string } {
  return { ok: false, error: toUserMessage(error) };
}

export function invalid(error: ZodError): { ok: false; error: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, error: "Certains champs sont invalides.", fieldErrors };
}
