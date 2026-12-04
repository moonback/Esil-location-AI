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

/** Blends two #rrggbb colours (amount of `b` from 0 to 1). */
export function mix(a: string, b: string, amount: number) {
  const ch = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(ch(a, i) * (1 - amount) + ch(b, i) * amount).toString(16).padStart(2, "0")).join("")}`;
}

/** CSS custom properties for :root. Only validated values reach this string (hex colours, a number, a known font key). */
export function themeCss(value: unknown) {
  const t = readTheme(value);
  // ":root:root" outranks globals.css whatever the order of the two in <head>.
  return `:root:root{--ink:${t.ink};--ink-soft:${mix(t.ink, WHITE, 0.07)};--brass:${t.brass};--brass-deep:${t.brass_deep};--background:${t.background};--radius:${t.radius}rem;--font-display:var(--font-${t.fonts}-display);--font-body:var(--font-${t.fonts}-body)}`;
}
