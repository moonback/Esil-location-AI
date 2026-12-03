import { z } from "zod";

/** What a visitor has told the assistant about their event: read from their own messages, then completed by the assistant's notes (latest wins). */
export type EventBrief = {
  type?: string; guests?: number; date?: string; place?: string; budget?: string;
  /** Town, venue or kind of venue ("salle des fêtes à Lyon"). */
  venue?: string;
  /** Times or duration ("de 18 h à 2 h", "tout le week-end"). */
  schedule?: string;
  /** Atmosphere or theme ("bohème", "soirée années 80"). */
  mood?: string;
  /** Key moments needing equipment ("discours, première danse, DJ"). */
  moments?: string;
  /** Practical constraints ("pas d'électricité sur place", "3e étage sans ascenseur"). */
  constraints?: string;
};

/** Must match the labels below and the keys of event-checklist's BY_TYPE. */
export const EVENT_TYPES = ["Mariage", "Anniversaire", "Cérémonie", "Événement pro", "Soirée", "Concert / festival", "Autre"] as const;

const note = z.string().trim().min(1).max(160);
/** The assistant's notes and the brief the browser sends back: model and client input, so every field is bounded. */
export const eventNotesSchema = z.object({
  type: z.enum(EVENT_TYPES).optional(),
  guests: z.coerce.number().int().min(1).max(100_000).optional(),
  date: note.optional(), place: note.optional(), budget: note.optional(),
  venue: note.optional(), schedule: note.optional(), mood: note.optional(), moments: note.optional(), constraints: note.optional(),
});

/** Brief of a whole conversation, in order: each visitor message (regex reading) and each note stored on an answer overrides what came before. */
export function mergedEventBrief(messages: { kind: string; content: string; tool_result?: unknown }[]): EventBrief {
  const brief: EventBrief = {};
  for (const message of messages) {
    if (message.kind === "admin") Object.assign(brief, eventBrief([message.content]));
    const notes = eventNotesSchema.safeParse((message.tool_result as { evenement?: unknown } | null)?.evenement);
    if (notes.success) Object.assign(brief, Object.fromEntries(Object.entries(notes.data).filter(([, value]) => value !== undefined)));
  }
  return brief;
}

// shortcut: French keyword patterns, no model call; ask the API to return a structured brief if visitors phrase things these miss.
// Letter lookarounds instead of \b: \b ignores accented letters ("soirée", "intérieur").
const word = (body: string) => new RegExp(`(?<!\\p{L})(?:${body})(?!\\p{L})`, "iu");

const TYPES: [RegExp, string][] = [
  [word("mariages?|noces?"), "Mariage"],
  [word("anniversaires?"), "Anniversaire"],
  [word("baptêmes?|baptemes?|communions?"), "Cérémonie"],
  [word("séminaires?|seminaires?|conférences?|conferences?|salons?"), "Événement pro"],
  [word("galas?|cocktails?|soirées?|soirees?"), "Soirée"],
  [word("concerts?|festivals?"), "Concert / festival"],
];
const MONTHS = "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre";
const GUESTS = word("(\\d{1,5})\\s*(?:invités?|invites?|personnes?|convives?|participants?|pers\\.?)");
const DATE = word(`(?:\\d{1,2}(?:er)?\\s+)?(?:${MONTHS})(?:\\s+\\d{4})?|\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?`);
const PLACE = word("en\\s+extérieur|en\\s+exterieur|en\\s+intérieur|en\\s+interieur|en\\s+plein\\s+air|sous\\s+(?:un\\s+)?chapiteau");
const BUDGET = /budget\D{0,25}(\d[\d\s.]*(?:k)?)\s*(?:€|euros?|k)/iu;

export function eventBrief(visitorTexts: string[]): EventBrief {
  const brief: EventBrief = {};
  for (const raw of visitorTexts) {
    const text = raw.replace(/@\[[^\]]+\]\([^)]+\)/g, " "); // product names ("Sono mariage") are not event details
    const type = TYPES.find(([pattern]) => pattern.test(text));
    if (type) brief.type = type[1];
    const guests = GUESTS.exec(text);
    if (guests) brief.guests = Number(guests[1]);
    const date = DATE.exec(text);
    if (date) brief.date = date[0].toLowerCase();
    const place = PLACE.exec(text);
    if (place) brief.place = place[0].replace(/^en\s+/i, "").replace(/\s+/g, " ").toLowerCase();
    const budget = BUDGET.exec(text);
    if (budget) brief.budget = `${budget[1].trim()} €`;
  }
  return brief;
}
