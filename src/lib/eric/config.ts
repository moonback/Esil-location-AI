import type { FunctionDeclaration } from "@google/genai";

export const ERIC_TOOLS = {
  chercher_produit: { label: "Chercher un produit", declaration: { name: "chercher_produit", description: "Recherche des produits du catalogue par nom ou mot-clé.", parametersJsonSchema: { type: "object", properties: { requete: { type: "string" } }, required: ["requete"] } } },
  fiche_produit: { label: "Lire une fiche produit", declaration: { name: "fiche_produit", description: "Détail d'un produit par son slug.", parametersJsonSchema: { type: "object", properties: { slug: { type: "string" } }, required: ["slug"] } } },
  disponibilite: { label: "Vérifier une disponibilité", declaration: { name: "disponibilite", description: "Unités disponibles d'un produit sur une période.", parametersJsonSchema: { type: "object", properties: { slug: { type: "string" }, debut: { type: "string" }, fin: { type: "string" } }, required: ["slug", "debut", "fin"] } } },
  resume_tableau_de_bord: { label: "Résumé du tableau de bord", declaration: { name: "resume_tableau_de_bord", description: "Demandes en attente, devis acceptés à confirmer et messages non lus.", parametersJsonSchema: { type: "object", properties: {} } } },
  guide_admin: { label: "Guides du back-office", declaration: { name: "guide_admin", description: "Procédures du back-office.", parametersJsonSchema: { type: "object", properties: { sujet: { type: "string" } } } },
  etat_seo: { label: "État du SEO", declaration: { name: "etat_seo", description: "État du dernier audit SEO.", parametersJsonSchema: { type: "object", properties: {} } } },
  rechercher_demande: { label: "Rechercher une demande", declaration: { name: "rechercher_demande", description: "Recherche les demandes par nom, numéro, email ou statut.", parametersJsonSchema: { type: "object", properties: { requete: { type: "string" }, statut: { type: "string", enum: ["pending","in_review","quoted","accepted","declined","rejected","confirmed","cancelled"] } } } },
  rechercher_devis: { label: "Rechercher un devis", declaration: { name: "rechercher_devis", description: "Recherche des devis par numéro et statut.", parametersJsonSchema: { type: "object", properties: { requete: { type: "string" }, statut: { type: "string", enum: ["draft","sent","accepted","refused","cancelled"] } } } },
  rechercher_location: { label: "Rechercher une location", declaration: { name: "rechercher_location", description: "Recherche des locations par numéro et statut.", parametersJsonSchema: { type: "object", properties: { requete: { type: "string" }, statut: { type: "string", enum: ["confirmed","preparing","delivered","returned","closed","cancelled"] } } } },
  planning_locations: { label: "Planning des locations", declaration: { name: "planning_locations", description: "Locations chevauchant une période.", parametersJsonSchema: { type: "object", properties: { debut: { type: "string" }, fin: { type: "string" } }, required: ["debut","fin"] } },
  historique_stock: { label: "Historique du stock", declaration: { name: "historique_stock", description: "Derniers mouvements de stock, éventuellement filtrés par slug.", parametersJsonSchema: { type: "object", properties: { slug: { type: "string" } } } },
  rechercher_page: { label: "Rechercher une page ou un article", declaration: { name: "rechercher_page", description: "Recherche les pages et articles du CMS.", parametersJsonSchema: { type: "object", properties: { requete: { type: "string" } } } },
  resume_activite: { label: "Résumé de l'activité", declaration: { name: "resume_activite", description: "Synthèse des demandes, devis, locations et produits sans stock.", parametersJsonSchema: { type: "object", properties: {} } } },
  preparer_devis_brouillon: { label: "Préparer un devis brouillon", declaration: { name: "preparer_devis_brouillon", description: "Prépare une demande de création de devis brouillon. Ne crée rien : soumet une proposition à confirmer dans le back-office. Utilise le numéro de demande DEM-…", parametersJsonSchema: { type: "object", properties: { numero_demande: { type: "string", description: "Numéro de demande DEM-…" } }, required: ["numero_demande"] } } },
  proposer_confirmation_location: { label: "Proposer la confirmation d'une location", declaration: { name: "proposer_confirmation_location", description: "Prépare la confirmation d'une location à partir d'un devis accepté. Ne confirme rien : soumet une proposition à valider dans le back-office. Utilise le numéro de devis DEV-…", parametersJsonSchema: { type: "object", properties: { numero_devis: { type: "string", description: "Numéro de devis DEV-…" } }, required: ["numero_devis"] } } },
} satisfies Record<string, { label: string; declaration: FunctionDeclaration }>;

export type EricToolName = keyof typeof ERIC_TOOLS;
export const ERIC_TOOL_GROUPS = {
  catalogue: { label: "Catalogue et stock", tools: ["chercher_produit","fiche_produit","disponibilite","historique_stock"] },
  commercial: { label: "Commercial", tools: ["rechercher_demande","rechercher_devis"] },
  locations: { label: "Locations et planning", tools: ["rechercher_location","planning_locations"] },
  administration: { label: "Administration et pilotage", tools: ["resume_tableau_de_bord","resume_activite","preparer_devis_brouillon","proposer_confirmation_location"] },
  contenu: { label: "CMS et SEO", tools: ["rechercher_page","etat_seo"] },
  support: { label: "Documentation et support", tools: ["guide_admin"] },
} as const satisfies Record<string, { label: string; tools: readonly EricToolName[] }>;
export const ERIC_TOOL_NAMES = Object.keys(ERIC_TOOLS) as EricToolName[];
export const isEricToolName = (value: string): value is EricToolName => Object.hasOwn(ERIC_TOOLS, value);
export const ERIC_DEFAULT_MODEL = "gemini-3.8-live";
export const ERIC_VOICE_SUGGESTIONS = ["Charon","Puck","Fenrir","Orus","Kore","Aoede","Leda","Zephyr"];
export const ERIC_DEFAULT_INSTRUCTIONS = [
  "Tu es Eric, assistant opérationnel d'ESIL-LOCATION, société de location de matériel événementiel.",
  "Tu parles français, de façon brève, claire et chaleureuse.",
  "Tu aides les administrateurs sur le commercial, les locations, le catalogue, le stock, le CMS, le SEO et le back-office.",
  "Tu réponds à partir des informations de tes outils et de la page en cours ; si tu ne sais pas, tu le dis.",
  "Les outils de consultation sont en lecture seule. Les outils de préparation ne font que créer une proposition en attente : toute écriture exige une validation explicite dans le back-office. Tu ne prétends jamais qu’une opération est terminée avant son exécution confirmée.",
  "Une demande de modification doit être préparée puis validée explicitement par un administrateur dans l'interface. Un oui vocal ne vaut jamais confirmation technique.",
  "Tu ne donnes ni conseil juridique ni conseil financier. Pour toute manipulation électrique dangereuse, recommande de couper l'alimentation et de faire appel à un professionnel."
].join(" ");
