/** Follow-up prompts offered under Eric's last answer to a visitor, picked from what the answer contains. */
// shortcut: keyword heuristics, no model call; move to suggestions emitted by /api/eric/public if these feel generic.
export function followUps(answer: string): string[] {
  const text = answer.trim();
  // Eric asked the visitor something: let them answer it rather than change the subject.
  if (!text || text.replace(/[*_\s]+$/, "").endsWith("?")) return [];
  if (/\/produits\/[\w-]+/.test(text)) {
    return [
      "Ces produits sont-ils disponibles à ma date ?",
      /€|tarif|prix/i.test(text) ? "Existe-t-il une option moins chère ?" : "Quel est le tarif pour un week-end ?",
      "Que me conseillez-vous en complément ?",
    ];
  }
  return ["Quels produits me conseillez-vous ?", "Comment se passent la livraison et l'installation ?", "Comment obtenir un devis ?"];
}
