import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { formatEuros, parseDate } from "@/lib/pricing";
import { DEFAULT_THEME } from "@/lib/theme";
import { defaultTexts, escapeHtml, fillSubject, textToEmailHtml, type EmailKey, type EmailTexts, type EmailVars } from "./customizable";

export { escapeHtml };

export type Brand = {
  company_name: string;
  address: string;
  phone: string | null;
  email: string | null;
  siteUrl: string;
  /** Theme colours from Admin › Apparence; the brand defaults otherwise. */
  colors?: { ink: string; brass: string; background: string };
};

export function frDate(iso: string): string {
  const d = parseDate(iso);
  return d ? format(d, "d MMMM yyyy", { locale: fr }) : iso;
}

const TAUPE = "#6b645a";
const PARAGRAPH = "font-size:15px;line-height:1.6;margin:0 0 16px";
const colorsOf = (brand: Brand) => brand.colors ?? { ink: DEFAULT_THEME.ink, brass: DEFAULT_THEME.brass, background: DEFAULT_THEME.background };

function layout(brand: Brand, title: string, body: string): string {
  const { ink, brass, background } = colorsOf(brand);
  const contact = [brand.address, brand.phone, brand.email].filter(Boolean).map(escapeHtml).join(" — ");
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:${background};font-family:Helvetica,Arial,sans-serif;color:${ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${background};padding:32px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e2d9ca">
<tr><td style="background:${ink};padding:28px 32px;color:#ffffff;font-family:Georgia,serif;font-size:20px;letter-spacing:4px;border-bottom:3px solid ${brass}">${escapeHtml(brand.company_name.toUpperCase())}</td></tr>
<tr><td style="padding:32px">
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:24px;margin:0 0 20px">${escapeHtml(title)}</h1>
${body}
</td></tr>
<tr><td style="border-top:1px solid #e2d9ca;padding:20px 32px;font-size:12px;color:${TAUPE}">${escapeHtml(brand.company_name)}${contact ? `<br>${contact}` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}

const p = (text: string) => `<p style="${PARAGRAPH}">${text}</p>`;
const button = (brand: Brand, href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="background:${colorsOf(brand).ink};color:#ffffff;text-decoration:none;padding:12px 22px;font-size:14px;display:inline-block">${escapeHtml(label)}</a></p>`;

type Line = { label: string; quantity: number; amountCents: number };
function linesTable(brand: Brand, lines: Line[], totalLabel: string, totalCents: number): string {
  const ink = colorsOf(brand).ink;
  const rows = lines
    .map(
      (l) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #efe8dc">${escapeHtml(l.label)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #efe8dc">${l.quantity}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #efe8dc">${escapeHtml(formatEuros(l.amountCents))}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:8px 0 24px">
<tr><th align="left" style="padding:8px 0;border-bottom:1px solid ${ink}">Matériel</th><th align="right" style="padding:8px 0;border-bottom:1px solid ${ink}">Qté</th><th align="right" style="padding:8px 0;border-bottom:1px solid ${ink}">Montant</th></tr>
${rows}
<tr><td colspan="2" style="padding:10px 0;font-weight:bold">${escapeHtml(totalLabel)}</td><td align="right" style="padding:10px 0;font-weight:bold">${escapeHtml(formatEuros(totalCents))}</td></tr></table>`;
}

/** Editable customer email: [intro] [fixed middle part from code] [closing text]. */
function custom(brand: Brand, key: EmailKey, texts: EmailTexts | undefined, vars: EmailVars, middle: string) {
  const t = texts ?? defaultTexts(key);
  const all = { ...vars, entreprise: brand.company_name };
  const subject = fillSubject(t.subject, all);
  const body = textToEmailHtml(t.intro, all, brand.siteUrl, PARAGRAPH) + middle + textToEmailHtml(t.outro, all, brand.siteUrl, PARAGRAPH);
  return { subject, html: layout(brand, subject, body) };
}

export type RequestSummary = Parameters<typeof logisticsDetails>[0] & {
  request_number: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  event_type: string;
  event_address: string;
  delivery_mode?: string;
  delivery_address: string | null;
  start_date: string;
  end_date: string;
  comment: string | null;
  estimated_total_cents: number;
  items: { product_name: string; quantity: number; line_total_cents: number }[];
};

export const DEPOT_PICKUP = "Retrait et retour au dépôt de Mantes-la-Ville";

const LIFTS: Record<string, string> = { none: "Sans ascenseur", elevator: "Ascenseur", freight: "Monte-charge" };

/** Preferred hours and site access as short French lines; unanswered items are left out. */
export function logisticsDetails(r: {
  delivery_mode?: string;
  delivery_time?: string | null;
  return_time?: string | null;
  access_floor?: number | null;
  access_lift?: string | null;
  access_easy?: boolean | null;
  access_wide_door?: boolean | null;
  access_stairs?: boolean | null;
}): string[] {
  const pickup = r.delivery_mode === "pickup";
  const hour = (t: string) => t.slice(0, 5).replace(":", "h"); // Postgres returns "14:30:00"
  return [
    r.delivery_time && `${pickup ? "Retrait souhaité" : "Livraison souhaitée"} à ${hour(r.delivery_time)}`,
    r.return_time && `${pickup ? "Retour souhaité" : "Reprise souhaitée"} à ${hour(r.return_time)}`,
    r.access_floor != null && (r.access_floor === 0 ? "Rez-de-chaussée" : `Étage ${r.access_floor}`),
    r.access_lift && LIFTS[r.access_lift],
    r.access_easy && "Accès facile (véhicule à proximité)",
    r.access_wide_door && "Porte assez large",
    r.access_stairs && "Escaliers à prévoir",
  ].filter((x): x is string => typeof x === "string" && x !== "");
}

const period = (start: string, end: string) => `du ${frDate(start)} au ${frDate(end)}`;

export function requestConfirmationEmail(brand: Brand, r: RequestSummary, texts?: EmailTexts) {
  const vars = { prenom: r.first_name, nom: r.last_name, numero: r.request_number, evenement: r.event_type, periode: period(r.start_date, r.end_date), montant: `${formatEuros(r.estimated_total_cents)} TTC` };
  const middle =
    linesTable(brand, r.items.map((i) => ({ label: i.product_name, quantity: i.quantity, amountCents: i.line_total_cents })), "Montant estimatif TTC", r.estimated_total_cents) +
    button(brand, `${brand.siteUrl}/compte/demandes`, "Suivre mes demandes");
  return custom(brand, "request_confirmation", texts, vars, middle);
}

export function adminNewRequestEmail(brand: Brand, r: RequestSummary, adminUrl: string) {
  const subject = `Nouvelle demande ${r.request_number} — ${r.first_name} ${r.last_name}`;
  const body = [
    p(`<strong>${escapeHtml(r.first_name)} ${escapeHtml(r.last_name)}</strong> — ${escapeHtml(r.email)} — ${escapeHtml(r.phone)}`),
    p(`${escapeHtml(r.event_type)}, ${escapeHtml(period(r.start_date, r.end_date))}<br>Adresse : ${escapeHtml(r.event_address)}${r.delivery_mode === "pickup" ? `<br>${DEPOT_PICKUP}` : r.delivery_address ? `<br>Livraison : ${escapeHtml(r.delivery_address)}` : ""}`),
    linesTable(brand, r.items.map((i) => ({ label: i.product_name, quantity: i.quantity, amountCents: i.line_total_cents })), "Estimation TTC", r.estimated_total_cents),
    logisticsDetails(r).length ? p(`Logistique : ${escapeHtml(logisticsDetails(r).join(" · "))}`) : "",
    r.comment ? p(`Commentaire : ${escapeHtml(r.comment)}`) : "",
    button(brand, adminUrl, "Ouvrir la demande"),
  ].join("");
  return { subject, html: layout(brand, subject, body) };
}

export type QuoteSummary = {
  quote_number: string;
  first_name: string;
  last_name: string;
  total_cents: number;
  valid_until: string;
  start_date: string;
  end_date: string;
};

const quoteVars = (q: QuoteSummary) => ({ prenom: q.first_name, nom: q.last_name, numero: q.quote_number, periode: period(q.start_date, q.end_date), montant: `${formatEuros(q.total_cents)} TTC`, validite: frDate(q.valid_until) });

export function quoteSentEmail(brand: Brand, q: QuoteSummary, link: string, texts?: EmailTexts) {
  return custom(brand, "quote_sent", texts, quoteVars(q), button(brand, link, "Consulter et répondre au devis"));
}

export function quoteAnswerCustomerEmail(brand: Brand, q: QuoteSummary, accepted: boolean, texts?: EmailTexts) {
  return custom(brand, accepted ? "quote_accepted" : "quote_refused", texts, quoteVars(q), "");
}

export function quoteAnswerAdminEmail(brand: Brand, q: QuoteSummary, accepted: boolean, adminUrl: string) {
  const subject = `${q.first_name} ${q.last_name} a ${accepted ? "accepté" : "refusé"} le devis ${q.quote_number}`;
  const body = [
    p(`Devis n° <strong>${escapeHtml(q.quote_number)}</strong> — ${escapeHtml(formatEuros(q.total_cents))} — ${escapeHtml(period(q.start_date, q.end_date))}.`),
    accepted ? p("Vous pouvez maintenant confirmer la location : la disponibilité du stock sera vérifiée.") : "",
    button(brand, adminUrl, "Ouvrir le devis"),
  ].join("");
  return { subject, html: layout(brand, subject, body) };
}

export function adminContactEmail(
  brand: Brand,
  m: { name: string; email: string; phone: string; message: string },
  adminUrl: string,
) {
  const subject = `Nouveau message de ${m.name}`;
  const body = [
    p(`<strong>${escapeHtml(m.name)}</strong> — ${escapeHtml(m.email)}${m.phone ? ` — ${escapeHtml(m.phone)}` : ""}`),
    `<p style="${PARAGRAPH};white-space:pre-line;border-left:3px solid ${colorsOf(brand).brass};padding-left:12px">${escapeHtml(m.message)}</p>`,
    button(brand, adminUrl, "Voir les messages"),
  ].join("");
  return { subject, html: layout(brand, subject, body) };
}

export function rentalConfirmedEmail(
  brand: Brand,
  r: { rental_number: string; first_name: string; last_name?: string; start_date: string; end_date: string; delivery_mode?: string; delivery_address: string | null },
  items: { label: string; quantity: number }[],
  texts?: EmailTexts,
) {
  const list = items.map((i) => `<li>${escapeHtml(i.label)} × ${i.quantity}</li>`).join("");
  const middle = `<ul style="${PARAGRAPH};padding-left:20px">${list}</ul>` + (r.delivery_mode === "pickup" ? p(DEPOT_PICKUP) : r.delivery_address ? p(`Adresse : ${escapeHtml(r.delivery_address)}`) : "");
  return custom(brand, "rental_confirmed", texts, { prenom: r.first_name, nom: r.last_name ?? "", numero: r.rental_number, periode: period(r.start_date, r.end_date) }, middle);
}

/** Sample data for the admin preview (never sent). */
export function sampleEmail(brand: Brand, key: EmailKey, texts: EmailTexts) {
  const q: QuoteSummary = { quote_number: "DEV-2026-000042", first_name: "Camille", last_name: "Martin", total_cents: 128_000, valid_until: "2026-12-31", start_date: "2026-06-12", end_date: "2026-06-14" };
  const items = [{ product_name: "Chapiteau réception 5 × 10 m", quantity: 1, line_total_cents: 135_000 }, { product_name: "Chaise Napoléon III", quantity: 80, line_total_cents: 84_000 }];
  switch (key) {
    case "request_confirmation":
      return requestConfirmationEmail(brand, { request_number: "DEM-2026-000042", first_name: "Camille", last_name: "Martin", email: "", phone: "", event_type: "Mariage", event_address: "", delivery_address: null, start_date: q.start_date, end_date: q.end_date, comment: null, estimated_total_cents: 219_000, items }, texts);
    case "quote_sent":
      return quoteSentEmail(brand, q, `${brand.siteUrl}/devis/exemple`, texts);
    case "quote_accepted":
    case "quote_refused":
      return quoteAnswerCustomerEmail(brand, q, key === "quote_accepted", texts);
    case "rental_confirmed":
      return rentalConfirmedEmail(brand, { rental_number: "LOC-2026-000042", first_name: "Camille", last_name: "Martin", start_date: q.start_date, end_date: q.end_date, delivery_address: "12 rue des Lilas, 78520 Limay" }, items.map((i) => ({ label: i.product_name, quantity: i.quantity })), texts);
  }
}
