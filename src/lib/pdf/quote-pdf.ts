import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { z } from "zod";
import { DEPOT_PICKUP, frDate } from "@/lib/email/templates";
import { daysCell, formatEuros } from "@/lib/pricing";
import { readTheme } from "@/lib/theme";

/** Quote PDF options edited in Admin › Apparence (company_settings.quote_pdf). */
export const quotePdfSchema = z.object({
  accent: z.union([z.literal(""), z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Couleur au format #rrggbb.")]).default(""),
  show_logo: z.boolean().default(true),
  legal_mentions: z.string().trim().max(1500, "1500 caractères maximum.").default(""),
  annex_terms: z.boolean().default(false),
});
export type QuotePdfOptions = z.infer<typeof quotePdfSchema>;
export const readQuotePdf = (value: unknown): QuotePdfOptions => quotePdfSchema.safeParse(value ?? {}).data ?? quotePdfSchema.parse({});

const hexRgb = (hex: string) => rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);

export type QuotePdfData = {
  quote: {
    quote_number: string;
    issue_date: string;
    valid_until: string;
    start_date: string;
    end_date: string;
    delivery_fee_cents: number;
    discount_cents: number;
    extra_fees_cents: number;
    extra_fees_label: string | null;
    subtotal_cents: number;
    total_cents: number;
    conditions: string | null;
    notes: string | null;
  };
  items: { label: string; quantity: number; days: number; billed_days?: number | null; unit_price_cents: number; line_total_cents: number }[];
  client: {
    request_number: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    event_type: string;
    event_address: string;
    delivery_mode?: string;
    delivery_address: string | null;
  };
  company: {
    company_name: string;
    logo_url: string | null;
    address: string | null;
    postal_code: string | null;
    city: string | null;
    phone: string | null;
    email: string | null;
    siret: string | null;
    vat_number: string | null;
    quote_footer: string | null;
    /** Lot 3 settings; optional so older callers and tests keep working. */
    theme?: unknown;
    quote_pdf?: unknown;
    rental_terms?: string | null;
  };
};

const A4: [number, number] = [595.28, 841.89];
const M = 48;
const TAUPE = rgb(0.42, 0.39, 0.35);
const RULE = rgb(0.89, 0.85, 0.79);

/** Standard PDF fonts only cover WinAnsi: normalise spaces and drop anything else. */
function makeCleaner(font: PDFFont) {
  const supported = new Set(font.getCharacterSet());
  return (text: string) =>
    Array.from(text.replace(/[   ]/g, " ").replace(/\t/g, " "))
      .map((ch) => (ch === "\n" || supported.has(ch.codePointAt(0)!) ? ch : "?"))
      .join("");
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) line = candidate;
      else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

async function loadLogo(doc: PDFDocument, url: string | null): Promise<PDFImage | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const type = res.headers.get("content-type") ?? "";
    if (type.includes("png")) return await doc.embedPng(bytes);
    if (type.includes("jpeg") || type.includes("jpg")) return await doc.embedJpg(bytes);
  } catch {
    // A missing or broken logo must never block the quote.
  }
  return null;
}

export async function renderQuotePdf(data: QuotePdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Devis ${data.quote.quote_number}`);
  doc.setAuthor(data.company.company_name);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serif = await doc.embedFont(StandardFonts.TimesRomanBold);
  const clean = makeCleaner(regular);
  const money = (cents: number) => clean(formatEuros(cents));
  const options = readQuotePdf(data.company.quote_pdf);
  const theme = readTheme(data.company.theme);
  const INK = hexRgb(theme.ink);
  // Accent text sits on white: the dark gold of the theme stays readable unless the team picks another colour.
  const BRASS = hexRgb(options.accent || theme.brass_deep);
  const logo = options.show_logo ? await loadLogo(doc, data.company.logo_url) : null;

  let page: PDFPage = doc.addPage(A4);
  let y = A4[1] - M;
  const width = A4[0] - 2 * M;

  const text = (value: string, x: number, size = 10, font = regular, color = INK) =>
    page.drawText(clean(value), { x, y, size, font, color });
  const textRight = (value: string, right: number, size = 10, font = regular, color = INK) => {
    const v = clean(value);
    page.drawText(v, { x: right - font.widthOfTextAtSize(v, size), y, size, font, color });
  };
  const rule = (color = RULE, thickness = 0.75) =>
    page.drawLine({ start: { x: M, y }, end: { x: A4[0] - M, y }, thickness, color });
  const newPage = () => {
    page = doc.addPage(A4);
    y = A4[1] - M;
  };
  const ensure = (height: number, onBreak?: () => void) => {
    if (y - height < M + 40) {
      newPage();
      onBreak?.();
    }
  };

  // ---------------------------------------------------------------- header
  if (logo) {
    const h = 44;
    const w = (logo.width / logo.height) * h;
    page.drawImage(logo, { x: M, y: y - h + 10, width: Math.min(w, 180), height: h });
  } else {
    page.drawText(clean(data.company.company_name), { x: M, y: y - 14, size: 20, font: serif, color: INK });
    page.drawLine({ start: { x: M, y: y - 22 }, end: { x: M + 60, y: y - 22 }, thickness: 1.2, color: BRASS });
    page.drawText("Location de matériel événementiel", { x: M, y: y - 34, size: 8, font: regular, color: TAUPE });
  }
  const c = data.company;
  const companyLines = [
    c.company_name,
    c.address,
    [c.postal_code, c.city].filter(Boolean).join(" "),
    c.phone,
    c.email,
  ].filter((l): l is string => Boolean(l));
  for (const [i, line] of companyLines.entries()) {
    textRight(line, A4[0] - M, i === 0 ? 10 : 9, i === 0 ? bold : regular, i === 0 ? INK : TAUPE);
    y -= 13;
  }
  y = Math.min(y, A4[1] - M - 60) - 20;

  page.drawText(clean(`Devis n° ${data.quote.quote_number}`), { x: M, y, size: 20, font: serif, color: INK });
  y -= 22;
  text(`Émis le ${frDate(data.quote.issue_date)} — valable jusqu'au ${frDate(data.quote.valid_until)}`, M, 9, regular, TAUPE);
  y -= 13;
  text(`Location du ${frDate(data.quote.start_date)} au ${frDate(data.quote.end_date)} — demande ${data.client.request_number}`, M, 9, regular, TAUPE);
  y -= 26;

  // ---------------------------------------------------------------- client block
  const cl = data.client;
  const blockTop = y;
  text("Client", M, 9, bold, BRASS);
  y -= 15;
  for (const line of [`${cl.first_name} ${cl.last_name}`, cl.email, cl.phone]) {
    text(line, M, 10);
    y -= 13;
  }
  const leftBottom = y;
  y = blockTop;
  const col2 = M + width / 2;
  text("Événement", col2, 9, bold, BRASS);
  y -= 15;
  const eventLines = [
    cl.event_type,
    ...wrap(clean(cl.event_address), regular, 10, width / 2),
    ...(cl.delivery_mode === "pickup" ? wrap(DEPOT_PICKUP, regular, 10, width / 2) : cl.delivery_address ? wrap(clean(`Livraison : ${cl.delivery_address}`), regular, 10, width / 2) : []),
  ];
  for (const line of eventLines) {
    text(line, col2, 10);
    y -= 13;
  }
  y = Math.min(y, leftBottom) - 18;

  // ---------------------------------------------------------------- lines table
  const cols = { qty: M + width * 0.6, days: M + width * 0.7, unit: M + width * 0.85, total: A4[0] - M };
  const discounted = data.items.some((i) => daysCell(i.days, i.billed_days) !== String(i.days));
  const tableHeader = () => {
    text("Désignation", M, 9, bold);
    textRight("Qté", cols.qty, 9, bold);
    textRight(discounted ? "Jours (fact.)" : "Jours", cols.days, 9, bold);
    textRight("P.U. TTC / jour", cols.unit, 9, bold);
    textRight("Total TTC", cols.total, 9, bold);
    y -= 8;
    rule(INK, 0.8);
    y -= 16;
  };
  tableHeader();
  for (const item of data.items) {
    const labelLines = wrap(clean(item.label), regular, 10, width * 0.55);
    ensure(labelLines.length * 13 + 10, tableHeader);
    textRight(String(item.quantity), cols.qty);
    textRight(daysCell(item.days, item.billed_days), cols.days);
    textRight(money(item.unit_price_cents), cols.unit);
    textRight(money(item.line_total_cents), cols.total);
    for (const line of labelLines) {
      text(line, M);
      y -= 13;
    }
    y += 3;
    rule();
    y -= 15;
  }

  // ---------------------------------------------------------------- totals
  const q = data.quote;
  const totals: [string, string][] = [["Sous-total", money(q.subtotal_cents)]];
  if (q.delivery_fee_cents) totals.push(["Frais de livraison", money(q.delivery_fee_cents)]);
  if (q.extra_fees_cents) totals.push([q.extra_fees_label || "Frais supplémentaires", money(q.extra_fees_cents)]);
  if (q.discount_cents) totals.push(["Remise", `- ${money(q.discount_cents)}`]);
  ensure(totals.length * 15 + 40);
  y -= 4;
  for (const [label, value] of totals) {
    textRight(label, cols.unit, 10, regular, TAUPE);
    textRight(value, cols.total);
    y -= 15;
  }
  y -= 2;
  page.drawLine({ start: { x: cols.days, y: y + 9 }, end: { x: cols.total, y: y + 9 }, thickness: 0.8, color: INK });
  y -= 6;
  textRight("Total TTC", cols.unit, 12, bold);
  textRight(money(q.total_cents), cols.total, 12, bold);
  y -= 30;

  // ---------------------------------------------------------------- notes & conditions
  const section = (title: string, body: string | null) => {
    if (!body?.trim()) return;
    const lines = wrap(clean(body.trim()), regular, 9, width);
    ensure(30);
    text(title, M, 10, bold, BRASS);
    y -= 15;
    for (const line of lines) {
      ensure(12);
      text(line, M, 9, regular, TAUPE);
      y -= 12;
    }
    y -= 12;
  };
  section("Notes", q.notes);
  section("Conditions de location", q.conditions);
  section("Mentions légales", options.legal_mentions);

  // ---------------------------------------------------------------- general terms as an annex
  if (options.annex_terms && data.company.rental_terms?.trim()) {
    newPage();
    page.drawText(clean("Annexe — Conditions générales de location"), { x: M, y, size: 14, font: serif, color: INK });
    y -= 24;
    for (const line of wrap(clean(data.company.rental_terms.trim()), regular, 8.5, width)) {
      ensure(11);
      text(line, M, 8.5, regular, TAUPE);
      y -= 11;
    }
  }

  // ---------------------------------------------------------------- footer on every page
  const legal = [c.company_name, c.siret ? `SIRET ${c.siret}` : null, c.vat_number ? `TVA ${c.vat_number}` : null]
    .filter(Boolean)
    .join(" — ");
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const footer = [c.quote_footer, legal].filter(Boolean).join(" — ");
    const lines = wrap(clean(footer), regular, 7.5, width - 60).slice(0, 3);
    lines.forEach((line, j) => p.drawText(line, { x: M, y: M - 10 - j * 10, size: 7.5, font: regular, color: TAUPE }));
    const n = clean(`${i + 1} / ${pages.length}`);
    p.drawText(n, { x: A4[0] - M - regular.widthOfTextAtSize(n, 7.5), y: M - 10, size: 7.5, font: regular, color: TAUPE });
  });

  return doc.save();
}
