import type { FunctionDeclaration } from "@google/genai";

/** Read-only tools Eric may call. Names are the contract between Gemini, the client relay and the server. */
export const ERIC_TOOLS = {
  chercher_produit: {
    label: "Chercher un produit",
    declaration: {
      name: "chercher_produit",
      description: "Recherche des produits du catalogue par nom ou mot-clé. Renvoie nom, slug, catégorie, stock et prix par jour.",
      parametersJsonSchema: {
        type: "object",
        properties: { requete: { type: "string", description: "Nom ou mot-clé, ex. « enceinte » ou « chaise pliante »." } },
        required: ["requete"],
      },
    },
  },
  fiche_produit: {
    label: "Lire une fiche produit",
    declaration: {
      name: "fiche_produit",
      description: "Détail d'un produit : caractéristiques, description, stock. Utiliser le slug renvoyé par chercher_produit.",
      parametersJsonSchema: {
        type: "object",
        properties: { slug: { type: "string" } },
        required: ["slug"],
      },
    },
  },
  disponibilite: {
    label: "Vérifier une disponibilité",
    declaration: {
      name: "disponibilite",
      description: "Unités disponibles d'un produit sur une période (dates incluses, format AAAA-MM-JJ).",
      parametersJsonSchema: {
        type: "object",
        properties: {
          slug: { type: "string" },
          debut: { type: "string", description: "AAAA-MM-JJ" },
          fin: { type: "string", description: "AAAA-MM-JJ" },
        },
        required: ["slug", "debut", "fin"],
      },
    },
  },
  resume_tableau_de_bord: {
    label: "Résumé du tableau de bord",
    declaration: {
      name: "resume_tableau_de_bord",
      description: "Nombre de demandes en attente, de devis acceptés à confirmer et de messages non lus.",
      parametersJsonSchema: { type: "object", properties: {} },
    },
  },
  guide_admin: {
    label: "Guides du back-office",
    declaration: {
      name: "guide_admin",
      description: "Étapes pour réaliser une tâche dans l'administration. Sans sujet, renvoie la liste des guides.",
      parametersJsonSchema: {
        type: "object",
        properties: { sujet: { type: "string", description: "Ex. « créer un devis », « valider une proposition SEO »." } },
      },
    },
  },
  etat_seo: {
    label: "État du SEO",
    declaration: {
      name: "etat_seo",
      description: "Score SEO moyen du dernier audit, nombre de fiches à améliorer et de propositions en attente.",
      parametersJsonSchema: { type: "object", properties: {} },
    },
  },
} satisfies Record<string, { label: string; declaration: FunctionDeclaration }>;

export type EricToolName = keyof typeof ERIC_TOOLS;
export const ERIC_TOOL_NAMES = Object.keys(ERIC_TOOLS) as EricToolName[];
export const isEricToolName = (value: string): value is EricToolName => value in ERIC_TOOLS;

export const ERIC_DEFAULT_MODEL = "gemini-3.8-live";

/** Prebuilt voice names suggested in the settings form; any name the API accepts can be typed. */
export const ERIC_VOICE_SUGGESTIONS = ["Charon", "Puck", "Fenrir", "Orus", "Kore", "Aoede", "Leda", "Zephyr"];

export const ERIC_DEFAULT_INSTRUCTIONS = [
  "Tu es Eric, technicien d'ESIL-LOCATION, société de location de matériel événementiel.",
  "Tu parles français, de façon brève, claire et chaleureuse, comme au téléphone : deux ou trois phrases, puis tu laisses la parole.",
  "Tu aides l'administrateur à utiliser le back-office et à diagnostiquer le matériel (sonorisation, éclairage, branchements, montage).",
  "Tu ne réponds qu'à partir des informations de tes outils et de la page en cours ; si tu ne sais pas, tu le dis.",
  "Tu ne modifies jamais de données toi-même : tu expliques où cliquer.",
  "Tu ne donnes ni conseil juridique ni conseil financier.",
  "Pour toute manipulation électrique dangereuse, tu recommandes de couper l'alimentation et de faire appel à un professionnel.",
].join(" ");
