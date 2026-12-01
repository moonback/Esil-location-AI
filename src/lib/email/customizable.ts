import { z } from "zod";
import { parseRichText, type Inline } from "@/lib/cms/rich-text";

/**
 * Customer emails whose texts the team edits in Admin › Emails (table email_templates).
 * Only subject, intro and closing text are editable; item tables and buttons stay in code.
 */
export const EMAIL_TEMPLATES = {
  request_confirmation: {
    label: "Accusé de réception d'une demande de devis",
    when: "Envoyé au client dès qu'il envoie sa demande.",
    variables: ["prenom", "nom", "numero", "evenement", "periode", "montant", "entreprise"],
    subject: "Demande de devis {{numero}} bien reçue",
    intro: "Bonjour {{prenom}},\n\nNous avons bien reçu votre demande de devis n° **{{numero}}** pour votre événement ({{evenement}}) {{periode}}.",
    outro: "Ce montant est indicatif et hors frais de livraison. **Votre demande ne constitue pas une réservation** : le matériel est réservé uniquement après acceptation du devis que nous allons vous adresser.",
  },
  quote_sent: {
    label: "Envoi d'un devis",
    when: "Envoyé avec le devis PDF quand vous cliquez sur « Envoyer le devis ».",
    variables: ["prenom", "nom", "numero", "periode", "montant", "validite", "entreprise"],
    subject: "Votre devis {{numero}}",
    intro: "Bonjour {{prenom}},\n\nVeuillez trouver ci-joint notre devis n° **{{numero}}** pour une location {{periode}}, d'un montant total de **{{montant}}**.\n\nCe devis est valable jusqu'au {{validite}}. Vous pouvez l'accepter ou le refuser en ligne :",
    outro: "Le matériel est réservé à l'acceptation du devis, sous réserve de disponibilité à cette date.",
  },
  quote_accepted: {
    label: "Devis accepté par le client",
    when: "Envoyé au client quand il accepte le devis en ligne.",
    variables: ["prenom", "nom", "numero", "montant", "entreprise"],
    subject: "Devis {{numero}} accepté",
    intro: "Bonjour {{prenom}},\n\nMerci, nous avons bien enregistré votre acceptation du devis n° **{{numero}}** ({{montant}}).\n\nNous vérifions la disponibilité finale du matériel et vous confirmons la location très prochainement.",
    outro: "",
  },
  quote_refused: {
    label: "Devis refusé par le client",
    when: "Envoyé au client quand il refuse le devis en ligne.",
    variables: ["prenom", "nom", "numero", "montant", "entreprise"],
    subject: "Devis {{numero}} refusé",
    intro: "Bonjour {{prenom}},\n\nNous avons bien noté votre refus du devis n° **{{numero}}**. N'hésitez pas à nous contacter si vous souhaitez une nouvelle proposition.",
    outro: "",
  },
  rental_confirmed: {
    label: "Location confirmée",
    when: "Envoyé au client quand vous confirmez la location.",
    variables: ["prenom", "nom", "numero", "periode", "entreprise"],
    subject: "Location {{numero}} confirmée",
    intro: "Bonjour {{prenom}},\n\nVotre location n° **{{numero}}** est confirmée {{periode}}. Le matériel suivant vous est réservé :",
    outro: "Nous reviendrons vers vous pour organiser la livraison et le retour.",
  },
} as const;

export type EmailKey = keyof typeof EMAIL_TEMPLATES;
export const EMAIL_KEYS = Object.keys(EMAIL_TEMPLATES) as EmailKey[];
export type EmailTexts = { subject: string; intro: string; outro: string };
export type EmailVars = Partial<Record<string, string>>;

export const VARIABLE_LABELS: Record<string, string> = {
  prenom: "Prénom du client",
  nom: "Nom du client",
  numero: "Numéro de la demande, du devis ou de la location",
  evenement: "Type d'événement",
  periode: "Période (« du … au … »)",
  montant: "Montant total",
  validite: "Date de fin de validité du devis",
  entreprise: "Nom de votre entreprise",
};

const VAR = /\{\{\s*([a-z]+)\s*\}\}/g;

export function defaultTexts(key: EmailKey): EmailTexts {
  const t = EMAIL_TEMPLATES[key];
  return { subject: t.subject, intro: t.intro, outro: t.outro };
}

/** Texts as saved by the team: unknown variables are refused so a typo never reaches a customer. */
export function emailTextsSchema(key: EmailKey) {
  const allowed: readonly string[] = EMAIL_TEMPLATES[key].variables;
  const known = (value: string) => [...value.matchAll(VAR)].every((m) => allowed.includes(m[1]));
  const message = `Variable inconnue : utilisez uniquement ${allowed.map((v) => `{{${v}}}`).join(", ")}.`;
  return z.object({
    subject: z.string().trim().min(1, "L'objet est requis.").max(150, "150 caractères maximum.").refine(known, message),
    intro: z.string().trim().max(3000, "3000 caractères maximum.").refine(known, message),
    outro: z.string().trim().max(3000, "3000 caractères maximum.").refine(known, message),
  });
}

/** Stored row → texts, or the built-in default when missing or invalid. */
export function readTexts(key: EmailKey, row: unknown): EmailTexts {
  const parsed = emailTextsSchema(key).safeParse(row);
  return parsed.success ? parsed.data : defaultTexts(key);
}

const fill = (text: string, vars: EmailVars) => text.replace(VAR, (_, name: string) => vars[name] ?? "");

/** Subject line: variables filled, no line breaks (a header must stay on one line). */
export function fillSubject(subject: string, vars: EmailVars) {
  return fill(subject, vars).replace(/[\r\n]+/g, " ").trim();
}

export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * Team text → email HTML. The text is parsed first (paragraphs, **bold**, [links](…)), then variables are filled
 * inside text only and escaped: a customer's name can never add a link or formatting to the email.
 */
export function textToEmailHtml(source: string, vars: EmailVars, siteUrl: string, paragraphStyle: string) {
  const inline = (items: Inline[]) =>
    items
      .map((i) => {
        const text = escapeHtml(fill(i.text, vars));
        if (i.kind === "bold") return `<strong>${text}</strong>`;
        if (i.kind === "link") return `<a href="${escapeHtml(i.href.startsWith("/") ? `${siteUrl}${i.href}` : i.href)}">${text}</a>`;
        return text;
      })
      .join("");
  return parseRichText(source)
    .map((b) =>
      b.kind === "ul"
        ? `<ul style="${paragraphStyle};padding-left:20px">${b.items.map((it) => `<li>${inline(it)}</li>`).join("")}</ul>`
        : `<p style="${paragraphStyle}${b.kind === "h" ? ";font-weight:bold" : ""}">${inline(b.inlines)}</p>`,
    )
    .join("");
}
