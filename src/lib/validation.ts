import { z } from "zod";
import { isSafeHref } from "@/lib/cms/schema";
import { rentalDays, toISODate } from "@/lib/pricing";

// ------------------------------------------------------------------ primitives
const text = (label: string, max: number) =>
  z.string().trim().min(1, `${label} est requis.`).max(max, `${label} : ${max} caractères maximum.`);
const optionalText = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);

/** "a, b\nc" → ["a", "b", "c"], trimmed, lowercased duplicates removed. */
export function splitKeywords(value: string): string[] {
  const seen = new Set<string>();
  return value.split(/[,;\n]/).map((item) => item.trim()).filter((item) => {
    const key = item.toLocaleLowerCase("fr-FR");
    if (!item || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const emailField = z.string().trim().toLowerCase().pipe(z.email("Adresse email invalide."));
export const phoneField = z
  .string()
  .trim()
  .regex(/^[+0-9 ().-]{6,30}$/, "Numéro de téléphone invalide.");
export const isoDateField = z.iso.date("Date invalide.");
const cents = z.number().int().min(0, "Montant invalide.").max(100_000_000, "Montant trop élevé.");
const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug : lettres minuscules, chiffres et tirets uniquement.")
  .max(160);

// ------------------------------------------------------------------ rental period
export const periodSchema = z
  .object({ start_date: isoDateField, end_date: isoDateField })
  .refine((p) => p.start_date >= toISODate(new Date()), {
    path: ["start_date"],
    message: "La date de début ne peut pas être passée.",
  })
  .refine((p) => rentalDays(p.start_date, p.end_date) !== null, {
    path: ["end_date"],
    message: "La date de fin doit suivre la date de début (366 jours maximum).",
  });

// ------------------------------------------------------------------ quote request
export const cartItemSchema = z.object({
  product_id: z.uuid("Produit invalide."),
  quantity: z.number().int().min(1).max(100_000),
});

/** "12 rue des Lilas, 78520 Limay": street, then a 5-digit postcode and a city. */
const FULL_ADDRESS = /\S.*,\s*\d{5}\s+\S/;
const ADDRESS_MESSAGE = "Adresse complète requise : rue, code postal et ville.";
const postcode = z.string().trim().regex(/^\d{5}$/, "Code postal à 5 chiffres.");
const DELIVERY_PARTS = ["delivery_street", "delivery_postcode", "delivery_city"] as const;

export const quoteRequestContactSchema = z.object({
  delivery_mode: z.enum(["delivery", "pickup"]),
  first_name: text("Le prénom", 100),
  last_name: text("Le nom", 100),
  email: emailField,
  phone: phoneField,
  event_type: text("Le type d'événement", 100),
  event_address: text("L'adresse de l'événement", 300).regex(FULL_ADDRESS, ADDRESS_MESSAGE),
  delivery_address: optionalText(300).refine((s) => !s || FULL_ADDRESS.test(s), ADDRESS_MESSAGE),
  delivery_time: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide.")]),
  return_time: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide.")]),
  access_floor: z.union([z.literal(""), z.string().regex(/^-?\d{1,2}$/, "Étage invalide.")]),
  access_lift: z.enum(["", "none", "elevator", "freight"]),
  access_easy: z.boolean(),
  access_wide_door: z.boolean(),
  access_stairs: z.boolean(),
  comment: optionalText(2000),
});

/** Browser form: addresses typed in parts, joined into event_address / delivery_address on submit. */
export const quoteRequestFormSchema = quoteRequestContactSchema
  .omit({ event_address: true, delivery_address: true })
  .extend({
    event_street: text("L'adresse", 200),
    event_postcode: postcode,
    event_city: text("La ville", 100),
    delivery_street: optionalText(200),
    delivery_postcode: z.union([z.literal(""), postcode]),
    delivery_city: optionalText(100),
  })
  .superRefine((v, ctx) => {
    // Delivery address is optional, but once started it must be complete.
    if (v.delivery_mode === "pickup" || DELIVERY_PARTS.every((k) => !v[k])) return;
    for (const k of DELIVERY_PARTS) if (!v[k]) ctx.addIssue({ code: "custom", path: [k], message: "Complétez l'adresse de livraison." });
  });

export const joinAddress = (street: string, postcode: string, city: string) =>
  street.trim() ? `${street.trim()}, ${postcode.trim()} ${city.trim()}` : "";

export const quoteRequestSchema = quoteRequestContactSchema.and(periodSchema).and(
  z.object({
    items: z.array(cartItemSchema).min(1, "Votre panier est vide.").max(100),
  }),
);
export type QuoteRequestInput = z.infer<typeof quoteRequestSchema>;

export const contactSchema = z.object({
  name: text("Le nom", 160),
  email: emailField,
  phone: z.union([z.literal(""), phoneField]),
  message: z.string().trim().min(10, "Votre message est trop court (10 caractères minimum).").max(4000, "4000 caractères maximum."),
});

// ------------------------------------------------------------------ auth & profile
const passwordField = z
  .string()
  .min(8, "8 caractères minimum.")
  .max(72, "72 caractères maximum.");

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Mot de passe requis."),
});

export const signUpSchema = z.object({
  first_name: text("Le prénom", 100),
  last_name: text("Le nom", 100),
  email: emailField,
  password: passwordField,
});

export const emailOnlySchema = z.object({ email: emailField });

export const newPasswordSchema = z
  .object({ password: passwordField, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Les mots de passe diffèrent." });

export const profileSchema = z.object({
  first_name: text("Le prénom", 100),
  last_name: text("Le nom", 100),
  phone: z.union([z.literal(""), phoneField]),
  company: optionalText(160),
  address: optionalText(300),
});

// ------------------------------------------------------------------ admin: catalog
export const categorySchema = z.object({
  name: text("Le nom", 120),
  slug: slugField,
  description: optionalText(1000),
  intro: optionalText(10_000),
  seo_title: optionalText(70),
  seo_description: optionalText(170),
  seo_focus_keyword: optionalText(100),
  parent_id: z.union([z.literal(""), z.uuid()]),
  sort_order: z.coerce.number().int().min(0).max(10_000),
  is_active: z.boolean(),
});

export const featureSchema = z.object({
  label: text("Le libellé", 80),
  value: text("La valeur", 200),
});

export const productSchema = z.object({
  category_id: z.uuid("Catégorie requise."),
  name: text("Le nom", 160),
  slug: slugField,
  short_description: optionalText(300),
  description: optionalText(20_000),
  seo_title: optionalText(70),
  seo_description: optionalText(170),
  seo_focus_keyword: optionalText(100),
  /** Comma- or newline-separated in the form; split into seo_keywords[] on save. */
  seo_keywords: optionalText(1500).refine((value) => splitKeywords(value).length <= 15, "15 mots-clés maximum."),
  features: z.array(featureSchema).max(30),
  daily_price_cents: cents,
  stock_quantity: z.number().int().min(0).max(100_000),
  is_active: z.boolean(),
  is_featured: z.boolean(),
  degressive_pricing: z.boolean(),
});

// ------------------------------------------------------------------ admin: quotes
export const quoteLineSchema = z.object({
  product_id: z.uuid().nullable(),
  label: text("Le libellé", 200),
  quantity: z.number().int().min(1).max(100_000),
  unit_price_cents: cents,
  days: z.number().int().min(1).max(366),
});

export const quoteSchema = z
  .object({
    valid_until: isoDateField,
    start_date: isoDateField,
    end_date: isoDateField,
    delivery_fee_cents: cents,
    discount_cents: cents,
    extra_fees_cents: cents,
    extra_fees_label: optionalText(120),
    conditions: optionalText(5000),
    notes: optionalText(3000),
    lines: z.array(quoteLineSchema).max(200),
  })
  .refine((q) => rentalDays(q.start_date, q.end_date) !== null, {
    path: ["end_date"],
    message: "Période invalide.",
  });
export type QuoteInput = z.infer<typeof quoteSchema>;

// ------------------------------------------------------------------ admin: rentals & settings
export const rentalUpdateSchema = z
  .object({
    start_date: isoDateField,
    end_date: isoDateField,
    delivery_address: optionalText(300),
    notes: optionalText(3000),
  })
  .refine((r) => rentalDays(r.start_date, r.end_date) !== null, {
    path: ["end_date"],
    message: "Période invalide.",
  });

export const settingsSchema = z.object({
  company_name: text("Le nom de l'entreprise", 160),
  address: optionalText(300),
  postal_code: optionalText(20),
  city: optionalText(120),
  phone: z.union([z.literal(""), phoneField]),
  email: z.union([z.literal(""), emailField]),
  siret: z.union([z.literal(""), z.string().regex(/^\d{14}$/, "Le SIRET contient 14 chiffres.")]),
  vat_number: optionalText(40),
  legal_notice: optionalText(20_000),
  rental_terms: optionalText(20_000),
  delivery_fee_cents: cents,
  quote_validity_days: z.number().int().min(1).max(365),
  // Same rule as private.valid_duration_grid() in migration 20261201000029.
  duration_coefficients: z
    .array(z.number().finite("Coefficient invalide : nombre à 2 décimales maximum.").multipleOf(0.01, "2 décimales maximum."))
    .min(1, "Indiquez au moins le coefficient d'un jour.")
    .max(366)
    .refine((g) => g[0] === 1, "Le premier coefficient (1 jour) doit valoir 1.")
    .refine(
      (g) => g.every((c, i) => i === 0 || (c > g[i - 1] && c - g[i - 1] <= 1 + 1e-9)),
      "Chaque jour doit ajouter plus de 0 et au plus 1 jour facturé.",
    ),
  quote_default_conditions: optionalText(5000),
  quote_footer: optionalText(500),
  admin_notification_email: z.union([z.literal(""), emailField]),
  announcement_text: optionalText(200),
  announcement_variant: z.enum(["classic", "elegant", "promo", "info", "gradient"]),
  announcement_link: z.string().trim().max(300).refine((v) => v === "" || isSafeHref(v), "Lien invalide : commencez par / ou https://."),
  announcement_starts_on: z.union([z.literal(""), isoDateField]),
  announcement_ends_on: z.union([z.literal(""), isoDateField]),
}).refine((s) => !s.announcement_starts_on || !s.announcement_ends_on || s.announcement_ends_on >= s.announcement_starts_on, {
  path: ["announcement_ends_on"],
  message: "La date de fin doit suivre la date de début.",
});

export type AnnouncementVariant = z.infer<typeof settingsSchema>["announcement_variant"];
