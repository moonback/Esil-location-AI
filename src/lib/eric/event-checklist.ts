import type { EventBrief } from "@/lib/eric/event-brief";
import { foldText } from "@/lib/products/text-search";

/** One station of an event (sound, light…): `match` runs on folded cart item names, `ask` is what the visitor sends to get advice. */
type Station = { label: string; match: RegExp; ask: string };

// shortcut: keyword patterns on product names (cart items carry no category); add the category to cart items if stations get misjudged.
const STATIONS = {
  son: { label: "Son", match: /enceinte|sono|systeme son|systeme audio|\bsub\b|pack son|public adresse/, ask: "Quelle sonorisation me conseillez-vous pour mon événement ?" },
  micro: { label: "Micros", match: /micro/, ask: "Quels micros me conseillez-vous pour les discours ?" },
  // "projecteur" alone is also a video projector: only lighting ones count.
  lumiere: { label: "Lumière", match: /eclairage|lyre|boule a facette|boules? lumineuse|stroboscope|projecteur (led|sur batterie|uv|ambiance)|tube led|lampe|piste de dan/, ask: "Quel éclairage me conseillez-vous pour l'ambiance ?" },
  dj: { label: "DJ", match: /\bdj\b|mixage|platine/, ask: "Quel matériel DJ me conseillez-vous ?" },
  effets: { label: "Effets", match: /fumee|brouillard|bulles|etincelle|confettis|laser/, ask: "Quels effets spéciaux me conseillez-vous ?" },
  photo: { label: "Photobooth", match: /photo/, ask: "Avez-vous un photobooth à me conseiller ?" },
  video: { label: "Vidéo", match: /ecran|video|mur de led/, ask: "Quel matériel vidéo me conseillez-vous pour une présentation ?" },
  // "jeux de lumière" is lighting, not a game.
  jeux: { label: "Jeux", match: /\bjeux?\b(?! de lumiere)|arcade|air hockey|flechette|baby-foot|gonflable|quiz|simulateur|petanque|molkky/, ask: "Quels jeux et animations me conseillez-vous ?" },
  deco: { label: "Déco", match: /decoration|boule lumineuse|cube|fauteuil|mat d.eclairage|tetris|rubik|piste de dan/, ask: "Quelle décoration me conseillez-vous ?" },
  scene: { label: "Scène", match: /scene|structure/, ask: "Quelle scène ou structure me conseillez-vous ?" },
} satisfies Record<string, Station>;

type StationKey = keyof typeof STATIONS;

/** Stations usually needed, by type as read by eventBrief (keys must match its labels). */
const BY_TYPE: Record<string, StationKey[]> = {
  "Mariage": ["son", "micro", "lumiere", "effets", "photo", "jeux", "deco"],
  "Anniversaire": ["son", "lumiere", "jeux", "deco", "photo"],
  "Cérémonie": ["son", "micro", "lumiere", "deco"],
  "Événement pro": ["son", "micro", "video", "lumiere", "jeux"],
  "Soirée": ["son", "dj", "lumiere", "effets", "jeux", "deco"],
  "Concert / festival": ["son", "lumiere", "scene", "effets"],
};

export type ChecklistItem = { label: string; covered: boolean; ask: string };

/** What an event of this type usually needs, each station marked covered when the cart holds matching equipment. */
export function eventChecklist(type: EventBrief["type"], cartNames: string[]): ChecklistItem[] {
  const names = cartNames.map(foldText);
  return (type ? BY_TYPE[type] ?? [] : []).map((key) => {
    const station: Station = STATIONS[key];
    return { label: station.label, covered: names.some((name) => station.match.test(name)), ask: station.ask };
  });
}

/** "votre mariage du 14 juin 2027", for the welcome-back card; null when the brief has no type. */
export function briefPhrase(brief: EventBrief): string | null {
  if (!brief.type) return null;
  const date = brief.date ? (/^\d/.test(brief.date) ? ` du ${brief.date}` : ` en ${brief.date}`) : "";
  return `votre ${brief.type.toLocaleLowerCase("fr-FR")}${date}`;
}
