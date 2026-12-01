import { normalizeForMatch } from "@/lib/seo/audit";

/** Back-office how-tos Eric can read aloud. Kept short: they are spoken, not displayed. */
export const ERIC_GUIDES: { sujet: string; motsCles: string[]; etapes: string[] }[] = [
  {
    sujet: "Créer un devis",
    motsCles: ["devis", "proposition", "chiffrer"],
    etapes: [
      "Ouvrez Demandes et choisissez la demande du client.",
      "Cliquez sur Créer un devis : les lignes de la demande sont reprises.",
      "Ajustez quantités, prix, nombre de jours, livraison, frais et remise.",
      "Enregistrez le brouillon, vérifiez le PDF, puis cliquez sur Envoyer.",
    ],
  },
  {
    sujet: "Confirmer une location",
    motsCles: ["location", "confirmer", "accepte"],
    etapes: [
      "Ouvrez Devis et filtrez sur les devis acceptés.",
      "Ouvrez le devis puis cliquez sur Confirmer la location : la disponibilité est revérifiée.",
      "Suivez ensuite la location : préparation, livraison, retour, clôture.",
    ],
  },
  {
    sujet: "Ajouter un produit",
    motsCles: ["produit", "ajouter", "creer", "fiche", "photo"],
    etapes: [
      "Ouvrez Produits puis Nouveau produit.",
      "Renseignez nom, catégorie, prix par jour, stock et description.",
      "Ajoutez les caractéristiques, puis enregistrez pour pouvoir ajouter les photos.",
      "Complétez le mot-clé principal et les mots-clés pour le référencement.",
    ],
  },
  {
    sujet: "Gérer le stock",
    motsCles: ["stock", "quantite", "mouvement", "inventaire"],
    etapes: [
      "Ouvrez la fiche du produit dans Produits.",
      "Modifiez la quantité en stock : chaque changement crée un mouvement de stock.",
      "La disponibilité sur une période tient compte des locations confirmées, jour par jour.",
    ],
  },
  {
    sujet: "Valider une proposition SEO",
    motsCles: ["seo", "referencement", "proposition", "audit", "mot", "cle"],
    etapes: [
      "Ouvrez SEO intelligent. Lancez un audit si la liste est vide.",
      "Pour chaque fiche, comparez la valeur actuelle et la suggestion avec l'aperçu Google.",
      "Cliquez sur Valider pour appliquer, ou Rejeter pour l'ignorer.",
    ],
  },
  {
    sujet: "Publier une page ou un article",
    motsCles: ["page", "article", "blog", "publier", "cms"],
    etapes: [
      "Ouvrez Pages ou Blog et choisissez le contenu.",
      "Modifiez les blocs, enregistrez le brouillon et prévisualisez.",
      "Cliquez sur Publier ; l'historique permet de revenir à une version précédente.",
    ],
  },
  {
    sujet: "Modifier les paramètres de l'entreprise",
    motsCles: ["parametre", "entreprise", "coordonnees", "logo", "livraison", "annonce"],
    etapes: [
      "Ouvrez Paramètres.",
      "Modifiez identité, coordonnées, mentions légales, frais de livraison ou annonce.",
      "Enregistrez : le site et les devis utilisent immédiatement les nouvelles valeurs.",
    ],
  },
];

/** Best-matching guide for a spoken topic, or the list of topics when nothing matches. */
export function findGuide(topic: string | undefined) {
  const words = normalizeForMatch(topic ?? "").split(" ").filter((word) => word.length > 2);
  const scored = ERIC_GUIDES.map((guide) => ({
    guide,
    score: words.filter((word) => guide.motsCles.some((key) => key.startsWith(word.slice(0, 5)) || word.startsWith(key))).length,
  })).sort((a, b) => b.score - a.score);
  if (!scored[0] || scored[0].score === 0) return { sujetsDisponibles: ERIC_GUIDES.map((guide) => guide.sujet) };
  return { sujet: scored[0].guide.sujet, etapes: scored[0].guide.etapes };
}
