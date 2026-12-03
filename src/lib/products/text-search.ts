/** Keyword fallback for catalogue search when the semantic search is not allowed (visitors: it is admin-only). */

// Words that say nothing about the equipment: a visitor's sentence ("une sono pour un mariage de 100 personnes") keeps only "sono" and "mariage".
const STOP_WORDS = new Set([
  "les", "des", "une", "aux", "pour", "par", "avec", "dans", "sur", "sous", "entre", "mon", "mes", "notre", "nos", "votre", "vos", "leur", "leurs",
  "qui", "que", "quoi", "quel", "quelle", "quels", "quelles", "est", "sont", "avez", "avoir", "faut", "besoin", "cherche", "recherche", "voudrais", "veux",
  "location", "louer", "loue", "personnes", "personne", "pers", "invites", "invités", "convives", "participants", "environ", "plus", "moins", "tres", "très",
  "bonjour", "merci", "svp", "aussi", "comme", "tout", "tous", "toute", "toutes", "pas", "peu", "bien",
]);

export const foldText = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Up to 6 search terms: letters and digits only (safe inside a PostgREST `or` filter), no stop words or bare numbers, plural s/x dropped. */
export function searchTerms(query: string): string[] {
  const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 3 && !/^\d+$/.test(word));
  const meaningful = words.filter((word) => !STOP_WORDS.has(word));
  const terms = (meaningful.length ? meaningful : words).map((word) => (word.length > 4 ? word.replace(/[sx]$/, "") : word));
  return [...new Set(terms)].slice(0, 6);
}

/** Orders rows by how many terms they contain (accent-insensitive), a match in the name counting more. Rows matching no term are dropped. */
export function rankByTerms<T>(rows: T[], terms: string[], fields: (row: T) => { name: string; text: string }): T[] {
  const folded = terms.map(foldText);
  return rows
    .map((row, index) => {
      const { name, text } = fields(row);
      const inName = foldText(name);
      const inText = foldText(text);
      const matched = folded.filter((term) => inName.includes(term) || inText.includes(term));
      const score = folded.reduce((sum, term) => sum + (inName.includes(term) ? 3 : inText.includes(term) ? 1 : 0), 0);
      return { row, index, matched: matched.length, score };
    })
    .filter((entry) => entry.matched > 0)
    .sort((a, b) => b.matched - a.matched || b.score - a.score || a.index - b.index)
    .map((entry) => entry.row);
}
