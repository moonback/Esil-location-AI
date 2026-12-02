// Pure helpers turning the admin product CSV export (";"-separated, French headers) into product fields.
// No I/O here so the mapping is unit-tested (tests/unit/product-csv-import.test.ts).
import { slugify } from "@/lib/slug";

/** RFC 4180 CSV with the delimiter detected from the header line (";" or ","). Returns objects keyed by header. */
export function parseCsv(text: string): Record<string, string>[] {
  const body = text.replace(/^﻿/, "");
  const end = body.indexOf("\n");
  const firstLine = end < 0 ? body : body.slice(0, end);
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c === '"') {
        if (body[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  const header = (rows.shift() ?? []).map((h) => h.trim());
  return rows.filter((r) => r.some((v) => v.trim())).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/** Cuts at a word boundary so the text fits a database length limit. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40)).trimEnd()}…`;
}

/** "coupe-du-monde-football" → "Coupe du monde football" (name of a category created by the import). */
export function categoryName(slug: string): string {
  const words = slug.replace(/-/g, " ").trim();
  return words ? (words[0].toLocaleUpperCase("fr") + words.slice(1)).slice(0, 120) : slug;
}

const cents = (value: string | undefined) => {
  const n = Number(String(value ?? "").replace(/\s/g, "").replace(",", "."));
  return value?.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

export type CsvProduct = {
  line: number;
  externalRef: string | null;
  name: string;
  slug: string;
  categorySlugs: string[];
  description: string;
  daily_price_cents: number | null;
  /** null when the file says 0 or nothing: stock was not tracked, the import keeps or defaults the quantity. */
  stock: number | null;
  is_active: boolean;
  features: { label: string; value: string }[];
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
  images: string[];
};

export const REQUIRED_HEADERS = ["Nom", "Prix TTC", "Catégorie"] as const;

/** One CSV row → product fields (validation against productSchema happens in the server action). */
export function mapRow(row: Record<string, string>, index: number): CsvProduct {
  const name = (row["Nom"] ?? "").replace(/\s+/g, " ").trim();
  const promo = /^oui$/i.test((row["En promo"] ?? "").trim()) ? cents(row["Prix TTC promo"]) : null;
  const stock = Number.parseInt(row["Stock"] ?? "", 10);
  let features: CsvProduct["features"] = [];
  try {
    const raw: unknown = JSON.parse(row["Caractéristiques techniques"] || "{}");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      features = Object.entries(raw)
        .map(([label, value]) => ({ label: clip(label.trim(), 80), value: clip(String(value ?? "").trim(), 200) }))
        .filter((f) => f.label && f.value)
        .slice(0, 30);
    }
  } catch {
    // Not JSON: the product is imported without technical features.
  }
  return {
    line: index + 2, // the header is line 1
    externalRef: row["ID"]?.trim() ? `csv:${row["ID"].trim()}`.slice(0, 80) : null,
    name: clip(name, 160),
    slug: slugify(row["Slug"] || name),
    categorySlugs: [row["Catégorie"], row["Sous-catégorie"], row["Sous-sous-catégorie"]].map((s) => slugify(s ?? "")).filter(Boolean),
    description: (row["Description"] ?? "").trim(),
    daily_price_cents: promo ?? cents(row["Prix TTC"]),
    stock: stock > 0 ? stock : null,
    is_active: !/^non$/i.test((row["Disponible"] ?? "").trim()),
    features,
    seo_title: clip((row["SEO titre"] ?? "").trim(), 70),
    seo_description: clip((row["SEO description"] ?? "").trim(), 170),
    seo_keywords: (row["SEO mots-clés"] ?? "").split(/[,;\n]/).map((k) => k.trim()).filter(Boolean).slice(0, 15).join(", "),
    images: (row["Images"] ?? "").split(/[|,\s]+/).filter((s) => /^https:\/\//.test(s)),
  };
}
