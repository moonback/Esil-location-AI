import { z } from "zod";
import { imageSchema, isSafeHref } from "./schema";

/** Menus edited in the admin (table `menus`) and the floating contact button (company_settings.floating_contact). */

const label = (max: number) => z.string().trim().min(1, "Libellé requis.").max(max, `${max} caractères maximum.`);
const href = z.string().trim().max(300).refine(isSafeHref, "Lien invalide : commencez par /, https://, mailto: ou tel:.");
const optionalHref = z.string().trim().max(300).refine((v) => v === "" || isSafeHref(v), "Lien invalide : commencez par /, https://, mailto: ou tel:.").default("");

export const menuLinkSchema = z.object({ label: label(60), href });

export const mainItemSchema = z.object({
  id: z.string().min(1).max(40),
  label: label(40),
  href: optionalHref,
  columns: z
    .array(
      z.object({
        title: z.string().trim().max(60).default(""),
        // "" = only the links below · "*" = all top-level categories · a slug = that category's sub-categories.
        category: z.string().trim().max(160).default(""),
        links: z.array(menuLinkSchema).max(12).default([]),
      }),
    )
    .max(4, "4 colonnes maximum.")
    .default([]),
  featured_product_ids: z.array(z.uuid()).max(4, "4 produits mis en avant maximum.").default([]),
  promo: z.object({ image: imageSchema, label: z.string().trim().max(60).default(""), href: optionalHref }).nullable().default(null),
  layout: z.enum(["classic", "editorial", "showcase", "compact"]).default("classic"),
  intro: z.string().trim().max(160, "160 caractères maximum.").default(""),
});
export const MENU_LAYOUTS: { value: MainItem["layout"]; label: string; hint: string }[] = [
  { value: "classic", label: "Classique", hint: "Colonnes de liens, produits et visuel à droite, pleine largeur." },
  { value: "editorial", label: "Éditorial", hint: "Grand visuel de saison à gauche, introduction et liens à droite." },
  { value: "showcase", label: "Vitrine produits", hint: "Liens en colonne latérale, produits mis en avant en grand." },
  { value: "compact", label: "Compact", hint: "Petit panneau sous l'entrée, liens uniquement." },
];
export type MainItem = z.infer<typeof mainItemSchema>;
export const mainMenuSchema = z.array(mainItemSchema).max(8, "8 entrées maximum dans le menu principal.");

export const footerColumnSchema = z.object({
  id: z.string().min(1).max(40),
  title: label(60),
  links: z.array(menuLinkSchema).max(12, "12 liens maximum par colonne."),
});
export type FooterColumn = z.infer<typeof footerColumnSchema>;
export const footerMenuSchema = z.array(footerColumnSchema).max(3, "3 colonnes maximum.");

// Used when the menus row is missing or unreadable: the site must always have a navigation.
export const FALLBACK_MAIN: MainItem[] = [
  { href: "/", label: "Accueil" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/categories", label: "Catégories" },
  { href: "/#a-propos", label: "À propos" },
  { href: "/contact", label: "Contact" },
].map((l, i) => ({ ...l, id: String(i), columns: [], featured_product_ids: [], promo: null, layout: "classic" as const, intro: "" }));

export const FALLBACK_FOOTER: FooterColumn[] = [
  { id: "navigation", title: "Navigation", links: [{ label: "Accueil", href: "/" }, { label: "Catalogue", href: "/catalogue" }, { label: "Contact", href: "/contact" }] },
];

// ------------------------------------------------------------------ floating contact button
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide (HH:MM).");

/** "06 12 34 56 78" or "+33 6…" → "33612345678" (wa.me wants international digits only); null if not a phone number. */
export function whatsappDigits(input: string): string | null {
  const digits = input.replace(/[\s.()-]/g, "");
  const intl = digits.startsWith("+") ? digits.slice(1) : digits.startsWith("00") ? digits.slice(2) : /^0[1-9]\d{8}$/.test(digits) ? `33${digits.slice(1)}` : digits;
  return /^[1-9]\d{7,14}$/.test(intl) ? intl : null;
}

export const floatingContactSchema = z
  .object({
    enabled: z.boolean().default(false),
    phone: z.string().trim().max(30).regex(/^[+0-9 ().-]*$/, "Numéro invalide.").default(""),
    whatsapp: z.string().trim().max(30).refine((v) => v === "" || whatsappDigits(v) !== null, "Numéro WhatsApp invalide.").default(""),
    booking_url: optionalHref,
    booking_label: z.string().trim().max(40).default("Prendre rendez-vous"),
    days: z.array(z.number().int().min(1).max(7)).max(7).default([1, 2, 3, 4, 5]),
    start: time.default("09:00"),
    end: time.default("18:00"),
  })
  .refine((c) => c.start < c.end, { path: ["end"], message: "L'heure de fin doit suivre l'heure de début." })
  .refine((c) => !c.enabled || c.phone || c.whatsapp || c.booking_url, { path: ["enabled"], message: "Renseignez au moins un canal." });
export type FloatingContact = z.infer<typeof floatingContactSchema>;

export const DAY_LABELS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

/** Is the team reachable now? Weekday (1 = Monday) and time are taken in Paris, whatever the server's time zone. */
export function isOpenNow(c: Pick<FloatingContact, "days" | "start" | "end">, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday) + 1;
  const hhmm = `${parts.hour}:${parts.minute}`;
  return c.days.includes(day) && hhmm >= c.start && hhmm < c.end;
}
