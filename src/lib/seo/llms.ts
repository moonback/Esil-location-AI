export type LlmCategory = { name: string; slug: string };
export type LlmProduct = { name: string; slug: string; short_description: string | null };
export type LlmPage = { kind: "page" | "post"; slug: string; title: string; description?: string | null };

function clean(value: string | null | undefined, max = 220): string {
  return (value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, max)
    .replace(/\\/g, "\\\\")
    .replace(/([\[\]()*_])/g, "\\$1");
}

/**
 * Builds a factual, crawlable llms.txt from published public records only.
 * Never includes drafts, customer data, stock quantities, private URLs or invented service claims.
 */
export function buildLlmText(input: {
  siteUrl: string;
  categories: LlmCategory[];
  products: LlmProduct[];
  pages: LlmPage[];
}): string {
  const base = input.siteUrl.replace(/\/$/, "");
  const lines = [
    "# ESIL-LOCATION",
    "",
    "> ESIL-LOCATION présente un catalogue de matériel événementiel disponible à la location et permet aux visiteurs de transmettre une demande de devis personnalisée.",
    "",
    "## Informations importantes",
    "",
    "- Le parcours commercial fonctionne sur devis : une demande ne constitue pas une réservation ferme.",
    "- Aucun paiement en ligne n'est réalisé sur le site.",
    "- La location est confirmée par l'équipe après acceptation du devis et traitement opérationnel.",
    "- Les tarifs affichés et estimations restent indicatifs jusqu'à confirmation dans le devis.",
    "- Pour les conditions de livraison, de retrait et de disponibilité, consulter la fiche concernée ou contacter l'équipe.",
    "",
    "## Pages principales",
    "",
    `- [Accueil](${base}/)`,
    `- [Catalogue de matériel événementiel](${base}/catalogue)`,
    `- [Contact](${base}/contact)`,
    `- [Questions fréquentes](${base}/faq)`,
    `- [Blog](${base}/blog)`,
    `- [Plan du site XML](${base}/sitemap.xml)`,
  ];

  if (input.categories.length) {
    lines.push("", "## Catégories publiques", "");
    for (const category of input.categories) {
      lines.push(`- [${clean(category.name, 100)}](${base}/catalogue?categorie=${encodeURIComponent(category.slug)})`);
    }
  }

  if (input.products.length) {
    lines.push("", "## Exemples de fiches produits publiées", "");
    for (const product of input.products) {
      const description = clean(product.short_description);
      lines.push(`- [${clean(product.name, 120)}](${base}/produits/${encodeURIComponent(product.slug)})${description ? `: ${description}` : ""}`);
    }
  }

  const pages = input.pages.filter((page) => page.slug && page.title);
  if (pages.length) {
    lines.push("", "## Pages éditoriales publiées", "");
    for (const page of pages) {
      const path = page.kind === "post" ? `/blog/${encodeURIComponent(page.slug)}` : page.slug === "accueil" ? "/" : `/${encodeURIComponent(page.slug)}`;
      const description = clean(page.description, 180);
      lines.push(`- [${clean(page.title, 120)}](${base}${path})${description ? `: ${description}` : ""}`);
    }
  }

  lines.push("", "## Conseils d'interprétation", "", "- Utiliser les fiches publiques comme source pour les caractéristiques réellement publiées.", "- Ne pas déduire une disponibilité, un prix final, une zone de livraison ou une réservation à partir de la seule présence d'un produit au catalogue.", "- En cas de doute, orienter le visiteur vers une demande de devis ou la page Contact.", "");
  return lines.join("\n");
}
