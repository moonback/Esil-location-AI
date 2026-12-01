// Pure helpers turning a WooCommerce product export (CSV, French headers) into ESIL-LOCATION products.
// No I/O here so the mapping is unit-tested (tests/unit/woocommerce.test.ts).

/** RFC 4180 CSV: quoted fields, doubled quotes, newlines inside quotes. Returns objects keyed by header. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const header = (rows.shift() ?? []).map((h) => h.replace(/^﻿/, "").trim());
  return rows.filter((r) => r.some((v) => v.trim())).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/** Same rules as src/lib/slug.ts (kept in sync by the unit test). */
export function slugify(value) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160).replace(/-+$/g, "");
}

const ENTITIES = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", laquo: "«", raquo: "»", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", rsquo: "’", hellip: "…", euro: "€" };

/** HTML description → plain text with paragraphs and "- " lists (the app shows descriptions as text). */
export function htmlToText(html) {
  return html
    .replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/(p|div|h[1-6]|ul|ol|dl|dd|section)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Cuts at a word boundary so the text fits a database length limit. */
export function clip(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40)).trimEnd()}…`;
}

/** "A > B, A > B > C, D" → the most specific path, e.g. ["A", "B", "C"] (commas inside names are escaped as "\,"). */
export function pickCategoryPath(value) {
  const paths = value
    .split(/(?<!\\),/)
    .map((p) => p.replace(/\\,/g, ",").split(">").map((s) => s.trim()).filter(Boolean))
    .filter((p) => p.length && !(p.length === 1 && p[0] === "Non classé"));
  const best = paths.reduce((a, b) => (b.length > a.length ? b : a), []);
  return best.length ? best.slice(0, 3) : ["Non classé"]; // the app allows three levels
}

/** "Location pas chère pour le week end console Yamaha" → "Console Yamaha": the shop's SEO prefix, not the product's name. */
export function cleanName(name) {
  const stripped = name.replace(/^location\s+(?:de\s+)?(?:pas\s+ch[eè]re\s+)?(?:(?:pour\s+)?le\s+week[\s-]*end\b\s*)?(?:[-:]\s*)?/i, "").trim();
  return stripped ? stripped[0].toLocaleUpperCase("fr") + stripped.slice(1) : name;
}

const euros = (v) => {
  const n = Number(String(v).replace(",", ".").trim());
  return v && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

/** One CSV row → product fields, or null for rows that are not real products (variations, drafts without a name). */
export function mapRow(row) {
  const raw = (row["Nom"] ?? "").replace(/\s+/g, " ").trim();
  if (!raw || raw === "AUTO-DRAFT" || !/^simple/.test(row["Type"] ?? "")) return null;
  const name = cleanName(raw);
  const description = clip(htmlToText(row["Description"] ?? ""), 5000);
  const short = htmlToText(row["Description courte"] ?? "");
  // Many short descriptions only repeat the shop's address and opening hours: those are dropped.
  const usefulShort = short && !/demande de devis|limay|\d{1,2}\s*h\s*\d{0,2}\s*-/i.test(short) ? clip(short.replace(/\n+/g, " "), 300) : null;
  const features = [1, 2]
    .map((i) => ({ label: (row[`Nom de l’attribut ${i}`] ?? "").trim(), value: (row[`Valeur(s) de l’attribut ${i}`] ?? "").trim() }))
    .filter((f) => f.label && f.value)
    .map((f) => ({ label: clip(f.label, 80), value: clip(f.value, 200) }));
  return {
    external_ref: `woo:${row["ID"]}`,
    name: clip(name, 160),
    short_description: usefulShort,
    description: description || null,
    daily_price_cents: euros(row["Tarif régulier"]) ?? euros(row["Tarif promo"]) ?? 0,
    is_active: row["Publié"] === "1" && row["Visibilité dans le catalogue"] !== "hidden",
    is_featured: row["Mis en avant ?"] === "1",
    // WooCommerce did not track stock for rentals: one unit until the team sets the real quantity.
    stock_quantity: Number.parseInt(row["Stock"] ?? "", 10) > 0 ? Number.parseInt(row["Stock"], 10) : 1,
    features,
    categoryPath: pickCategoryPath(row["Catégories"] ?? ""),
    images: (row["Images"] ?? "").split(",").map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s)),
  };
}
