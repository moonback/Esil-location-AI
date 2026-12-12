import { z } from "zod";

/** Site theme edited in Admin › Apparence (company_settings.theme). Pure: used by the root layout, emails, PDF and the editor. */

export const FONT_PAIRS = {
  classique: "Playfair Display + Instrument Sans",
  moderne: "DM Serif Display + Inter",
  elegant: "Cormorant Garamond + Lato",
} as const;
export type FontPair = keyof typeof FONT_PAIRS;

const hex = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Couleur au format #rrggbb.");

export const DEFAULT_THEME = { ink: "#0f0e0c", brass: "#c9a24b", brass_deep: "#8a6a24", background: "#faf8f4", radius: 0.4, fonts: "classique" as FontPair };

/** Ready-made palettes; every one passes contrastChecks (verified when added). */
export const COLOUR_PRESETS = [
  { name: "Laiton classique", ink: "#0f0e0c", brass: "#c9a24b", brass_deep: "#8a6a24", background: "#faf8f4" },
  { name: "Bleu royal & soleil", ink: "#1e3a8a", brass: "#fbbf24", brass_deep: "#1d4ed8", background: "#f4f7ff" },
  { name: "Émeraude & citron vert", ink: "#064e3b", brass: "#a3e635", brass_deep: "#047857", background: "#f0fbf4" },
  { name: "Bordeaux & champagne", ink: "#7f1d1d", brass: "#fcd9a8", brass_deep: "#9f1239", background: "#fff7f2" },
  { name: "Violet & rose", ink: "#4c1d95", brass: "#f9a8d4", brass_deep: "#7e22ce", background: "#faf5ff" },
  { name: "Pétrole & abricot", ink: "#134e4a", brass: "#fdba74", brass_deep: "#0f766e", background: "#f0fbf9" },
  { name: "Terracotta & pêche", ink: "#7c2d12", brass: "#fed7aa", brass_deep: "#b4401a", background: "#fff8f1" },
  { name: "Marine & corail", ink: "#0c4a6e", brass: "#fda4af", brass_deep: "#be123c", background: "#f0f8ff" },
  { name: "Chocolat & caramel", ink: "#3f2a1d", brass: "#e9b872", brass_deep: "#8a5a2b", background: "#fbf6ef" },
  { name: "Noir & blanc", ink: "#111111", brass: "#e5e5e5", brass_deep: "#404040", background: "#ffffff" },
] as const;

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours (1 to 21). */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = "#ffffff";

/** Colour pairs actually used by the site, with the WCAG AA ratio each needs. */
export function contrastChecks(t: Pick<typeof DEFAULT_THEME, "ink" | "brass" | "brass_deep" | "background">) {
  return [
    { label: "Texte blanc sur le fond sombre (en-tête, pied de page)", ratio: contrast(WHITE, t.ink), min: 4.5, field: "ink" },
    { label: "Texte sombre sur les boutons dorés", ratio: contrast(t.ink, t.brass), min: 4.5, field: "brass" },
    { label: "Accent doré sur le fond sombre (titres)", ratio: contrast(t.brass, t.ink), min: 3, field: "brass" },
    { label: "Texte doré foncé sur blanc", ratio: contrast(t.brass_deep, WHITE), min: 4.5, field: "brass_deep" },
    { label: "Texte doré foncé sur le fond clair", ratio: contrast(t.brass_deep, t.background), min: 4.5, field: "brass_deep" },
    { label: "Texte sombre sur le fond clair", ratio: contrast(t.ink, t.background), min: 4.5, field: "background" },
  ];
}

export const themeSchema = z
  .object({
    ink: hex.default(DEFAULT_THEME.ink),
    brass: hex.default(DEFAULT_THEME.brass),
    brass_deep: hex.default(DEFAULT_THEME.brass_deep),
    background: hex.default(DEFAULT_THEME.background),
    radius: z.coerce.number().min(0, "0 minimum.").max(1.2, "1,2 maximum.").default(DEFAULT_THEME.radius),
    fonts: z.enum(Object.keys(FONT_PAIRS) as [FontPair, ...FontPair[]]).default(DEFAULT_THEME.fonts),
  })
  .superRefine((t, ctx) => {
    for (const c of contrastChecks(t)) {
      if (c.ratio < c.min) ctx.addIssue({ code: "custom", path: [c.field], message: `Contraste insuffisant : ${c.label.toLowerCase()} (${c.ratio.toFixed(1)}:1, ${c.min}:1 minimum).` });
    }
  });
export type Theme = z.infer<typeof themeSchema>;

/** Stored value → theme; anything unreadable or illegible falls back to the brand defaults. */
export function readTheme(value: unknown): Theme {
  const parsed = themeSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : { ...DEFAULT_THEME };
}

/** Public header layouts, chosen in Admin › Apparence and stored as `theme.header` (kept apart from themeSchema so a theme save never resets it). */
export const HEADER_VARIANTS = {
  classique: { label: "Classique", description: "Logo à gauche, navigation et actions sur une seule ligne." },
  centre: { label: "Logo centré", description: "Logo au centre, navigation sur une seconde ligne sur grand écran." },
  compact: { label: "Compact", description: "Barre plus fine et bouton devis discret, pour laisser place au contenu." },
  contact: { label: "Avec barre de contact", description: "Classique, surmonté d’une fine barre téléphone et e-mail." },
} as const;
export type HeaderVariant = keyof typeof HEADER_VARIANTS;
export const headerVariantSchema = z.enum(Object.keys(HEADER_VARIANTS) as [HeaderVariant, ...HeaderVariant[]]);

/** Stored theme → header variant; read on its own so an illegible palette doesn't also reset the header. */
export function readHeaderVariant(value: unknown): HeaderVariant {
  const header = value && typeof value === "object" ? (value as { header?: unknown }).header : undefined;
  return headerVariantSchema.catch("classique").parse(header);
}

/** Product detail page layouts, stored as `theme.product` and kept apart from themeSchema like `header`. */
export const PRODUCT_LAYOUTS = {
  classique: { label: "Classique", description: "Photos à gauche, informations et réservation à droite, onglets dessous." },
  inverse: { label: "Inversée", description: "Informations et réservation à gauche, photos à droite." },
  galerie: { label: "Grande galerie", description: "Photos en grand sur toute la largeur, informations en dessous." },
  epuree: { label: "Épurée", description: "Une seule colonne centrée, sans cadre, description affichée directement." },
  detaillee: { label: "Détaillée", description: "Panneau de réservation qui reste visible au défilement, description sous les photos." },
} as const;
export type ProductLayout = keyof typeof PRODUCT_LAYOUTS;
export const productLayoutSchema = z.enum(Object.keys(PRODUCT_LAYOUTS) as [ProductLayout, ...ProductLayout[]]);

export function readProductLayout(value: unknown): ProductLayout {
  const product = value && typeof value === "object" ? (value as { product?: unknown }).product : undefined;
  return productLayoutSchema.catch("classique").parse(product);
}

/** Product card styles (catalogue, CMS product blocks), stored as `theme.card` and kept apart from themeSchema like `header`. */
export const PRODUCT_CARDS = {
  classique: { label: "Classique", description: "Carte encadrée avec catégorie, prix, disponibilité et boutons." },
  compacte: { label: "Compacte", description: "Cartes plus petites, quatre par ligne sur grand écran, l’essentiel seulement." },
  epuree: { label: "Épurée", description: "Sans cadre : la photo, le nom et le prix, pour un rendu magazine." },
  liste: { label: "Liste", description: "Une ligne par produit, photo à gauche et informations à droite." },
  grande: { label: "Mise en avant", description: "Grandes cartes, deux par ligne, photo large et titre plus visible." },
  centree: { label: "Centrée", description: "Textes, prix et boutons centrés, coins très arrondis, style boutique." },
  sombre: { label: "Sombre", description: "Carte sur fond sombre, prix en couleur d’accent, pour un rendu premium." },
  vitrine: { label: "Vitrine", description: "Photo posée dans un écrin blanc sur une carte teintée, sans bordure." },
} as const;
export type ProductCardStyle = keyof typeof PRODUCT_CARDS;
export const productCardSchema = z.enum(Object.keys(PRODUCT_CARDS) as [ProductCardStyle, ...ProductCardStyle[]]);

export function readProductCard(value: unknown): ProductCardStyle {
  const card = value && typeof value === "object" ? (value as { card?: unknown }).card : undefined;
  return productCardSchema.catch("classique").parse(card);
}

/**
 * Seasonal themes, each stored under its own key of `theme` and kept apart from themeSchema like `header`.
 * Order = priority when several are active the same day. Default dates are MM-DD (end before start = crosses the year end).
 */
export const SEASONS = {
  newyear: { label: "Nouvel An", start: "12-26", end: "01-15", message: "Bonne année {année} ! Merci pour votre confiance", description: "Bandeau « Bonne année » et confettis multicolores." },
  festive: { label: "Noël", start: "12-10", end: "01-05", message: "Joyeux Noël ! Toute l'équipe vous souhaite de belles fêtes", description: "Logo de Noël, bandeau « Joyeux Noël » et neige." },
  valentin: { label: "Saint-Valentin", start: "02-07", end: "02-15", message: "Joyeuse Saint-Valentin ! Créez une soirée inoubliable", description: "Bandeau rose et cœurs qui s'envolent." },
  halloween: { label: "Halloween", start: "10-24", end: "11-01", message: "Joyeux Halloween ! Préparez vos soirées frissons avec nous", description: "Bandeau orange et violet, citrouilles, chauves-souris et fantômes." },
} as const;
export type Season = keyof typeof SEASONS;
export const seasonKeySchema = z.enum(Object.keys(SEASONS) as [Season, ...Season[]]);

export const festiveSchema = z
  .object({
    enabled: z.boolean(),
    starts_on: z.iso.date("Date de début invalide."),
    ends_on: z.iso.date("Date de fin invalide."),
    // Empty = the season's default message. Rendered as plain text by React, never as HTML.
    message: z.string().trim().max(160, "160 caractères maximum.").default(""),
  })
  .refine((f) => f.ends_on >= f.starts_on, { path: ["ends_on"], message: "La fin doit être après le début." });
export type Festive = z.infer<typeof festiveSchema>;

/** Today as YYYY-MM-DD in Paris time, like the announcement banner. */
export const parisToday = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(date);

/** Stored theme → one season's settings; when never saved, its current or next default dates, enabled. */
export function readSeason(value: unknown, season: Season, today = parisToday()): Festive {
  const stored = value && typeof value === "object" ? (value as Record<string, unknown>)[season] : undefined;
  const parsed = festiveSchema.safeParse(stored);
  if (parsed.success) return parsed.data;
  const { start, end } = SEASONS[season];
  const crosses = end < start;
  const md = today.slice(5);
  let year = Number(today.slice(0, 4));
  if (crosses && md <= end) year -= 1; // still in the window that began last year
  else if (!crosses && md > end) year += 1; // this year's window is over: show next year's
  return { enabled: true, starts_on: `${year}-${start}`, ends_on: `${crosses ? year + 1 : year}-${end}`, message: "" };
}

/** Banner text: the admin's message (or the season default) with {année} replaced by the coming (or current) year. */
export function seasonalGreeting(season: Season, message: string, today = parisToday()) {
  const [year, month] = today.split("-").map(Number);
  return (message || SEASONS[season].message).replaceAll("{année}", String(month === 12 ? year + 1 : year));
}

export const isFestiveActive = (f: Festive, today = parisToday()) => f.enabled && f.starts_on <= today && today <= f.ends_on;

export const SEASON_KEYS = Object.keys(SEASONS) as Season[];

/** The season shown today; the first in SEASONS order wins (New Year over Christmas). */
export function activeSeason(value: unknown, today = parisToday()): Season | null {
  return SEASON_KEYS.find((s) => isFestiveActive(readSeason(value, s, today), today)) ?? null;
}

/** Blends two #rrggbb colours (amount of `b` from 0 to 1). */
export function mix(a: string, b: string, amount: number) {
  const ch = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(ch(a, i) * (1 - amount) + ch(b, i) * amount).toString(16).padStart(2, "0")).join("")}`;
}

/** CSS custom properties for :root. Only validated values reach this string (hex colours, a number, a known font key). */
export function themeCss(value: unknown) {
  const t = readTheme(value);
  // Neutrals derive from the palette so surfaces follow it; amounts keep the default close to globals.css and taupe ≥ 4.5:1 on every surface.
  const tint = (ink: number, brass: number) => mix(mix(t.background, t.ink, ink), t.brass, brass);
  const paper = mix(t.background, WHITE, 0.6);
  // Secondary text: the softest ink/background blend that still reads at 4.5:1 on the tinted surfaces (lighter inks need less background).
  const taupe = [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.05, 0].map((a) => mix(t.ink, t.background, a)).find((c) => contrast(c, tint(0.035, 0.04)) >= 4.5 && contrast(c, tint(0.02, 0.05)) >= 4.5) ?? t.ink;
  const neutrals = `--paper:${paper};--card:${paper};--popover:${paper};--linen:${tint(0.02, 0.05)};--muted:${tint(0.035, 0.04)};--border:${tint(0.06, 0.07)};--input:${tint(0.1, 0.08)};--sand:${tint(0.04, 0.18)};--taupe:${taupe}`;
  // ":root:root" outranks globals.css whatever the order of the two in <head>.
  return `:root:root{--ink:${t.ink};--ink-soft:${mix(t.ink, WHITE, 0.07)};--brass:${t.brass};--brass-deep:${t.brass_deep};--background:${t.background};${neutrals};--radius:${t.radius}rem;--font-display:var(--font-${t.fonts}-display);--font-body:var(--font-${t.fonts}-body)}`;
}
