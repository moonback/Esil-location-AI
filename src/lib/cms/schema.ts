import { z } from "zod";
import { publicEnv } from "@/lib/env";

/** Content of a page or blog post: the draft row and every published snapshot share this shape. */

// next/image only accepts these hosts (next.config.ts remotePatterns): anything else would crash the render.
export function isAllowedImageUrl(url: string) {
  return url.startsWith(`${publicEnv.supabaseUrl}/storage/v1/object/public/`) || url.startsWith("https://images.unsplash.com/");
}

/** Links typed by editors: site paths, anchors, http(s), mailto and tel only (never javascript:). */
export function isSafeHref(href: string) {
  return /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(href.trim());
}

/** Video id of a YouTube link (watch, youtu.be, embed, shorts, live), or null when it is not one. */
export function youtubeId(url: string) {
  const m = url.trim().match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([\w-]{11})(?:[?&#/]|$)/i);
  return m ? m[1] : null;
}

const str = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`).default("");
const href = z.string().trim().max(300).refine((v) => v === "" || isSafeHref(v), "Lien invalide : commencez par /, https://, mailto: ou tel:.").default("");

export const imageSchema = z.object({
  url: z.string().trim().max(1000).refine(isAllowedImageUrl, "Choisissez une image de la médiathèque."),
  alt: z.string().trim().min(1, "Le texte alternatif est obligatoire.").max(200),
  focus: z.string().regex(/^(100|\d{1,2})% (100|\d{1,2})%$/).default("50% 50%"),
}, { error: (issue) => (issue.input == null ? "Choisissez une image." : undefined) });
export type CmsImage = z.infer<typeof imageSchema>;

export const videoSchema = z.object({
  url: z.string().trim().max(1000).refine((url) => url.startsWith(publicEnv.supabaseUrl + "/storage/v1/object/public/catalog/"), "Choisissez une vidéo MP4 de la médiathèque."),
  alt: z.string().trim().min(1, "La description est obligatoire.").max(200),
});
export type CmsVideo = z.infer<typeof videoSchema>;

const base = {
  id: z.string().min(1).max(40),
  anchor: z.string().trim().max(60).regex(/^([a-z0-9-]*)$/, "Ancre : minuscules, chiffres et tirets.").default(""),
  // Hidden blocks stay in the page content but are not rendered on the site.
  hidden: z.boolean().default(false),
};

// Title/text size and entrance effect for title-led blocks; "auto" keeps each presentation's own look.
const display = {
  effect: z.enum(["auto", "rise", "fade", "zoom", "slide", "reveal"]).default("auto"),
  title_size: z.enum(["auto", "s", "m", "l", "xl"]).default("auto"),
  text_size: z.enum(["auto", "s", "m", "l"]).default("auto"),
};

export const FEATURE_ICONS = ["check", "shield", "messages", "truck", "headset", "star", "calendar", "sparkles"] as const;

export const blockSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    ...display,
    type: z.literal("hero"), variant: z.enum(["overlay", "centered", "split", "bottom", "minimal", "reverse", "boxed", "glass"]).default("overlay"),
    eyebrow: str(80),
    title: z.string().trim().min(1, "Le titre est requis.").max(160),
    text: str(10_000),
    media_mode: z.enum(["image", "carousel", "video"]).default("image"),
    image: imageSchema.nullable().default(null),
    images: z.array(imageSchema).max(10, "10 images maximum.").default([]),
    video: videoSchema.nullable().default(null),
    autoplay: z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]).default(true),
    interval: z.coerce.number().int().min(3).max(12).default(5),
    overlay_opacity: z.coerce.number().int().min(0).max(100).default(100),
    primary_label: str(60),
    primary_href: href,
    secondary_label: str(60),
    secondary_href: href,
  }),
  z.object({
    ...base,
    type: z.literal("text"), variant: z.enum(["classic", "centered", "highlight", "image-left", "image-right", "image-top"]).default("classic"),
    eyebrow: str(80),
    title: str(160),
    body: str(10_000),
    image: imageSchema.nullable().default(null),
    image_side: z.enum(["left", "right"]).default("right"),
    cta_label: str(60),
    cta_href: href,
  }),
  z.object({ ...base, type: z.literal("custom"), eyebrow: str(80), title: str(160), body: str(10_000), image: imageSchema.nullable().default(null), image_side: z.enum(["left", "right"]).default("right"), variant: z.enum(["plain", "soft", "dark"]).default("plain"), cta_label: str(60), cta_href: href }),
  z.object({ ...base, type: z.literal("image"), variant: z.enum(["contained", "full", "framed", "polaroid", "dark", "wide", "overlay", "portrait"]).default("contained"), image: imageSchema, caption: str(300) }),
  z.object({
    ...base,
    type: z.literal("slider"), variant: z.enum(["overlay", "split", "centered", "fade", "progress", "thumbs", "reverse", "dark"]).default("overlay"),
    title: str(160),
    autoplay: z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]).default(true),
    interval: z.coerce.number().int().min(3).max(12).default(5),
    slides: z.array(z.object({
      image: imageSchema,
      title: str(160),
      text: str(10_000),
      cta_label: str(60),
      cta_href: href,
    })).min(1, "Ajoutez au moins une diapositive.").max(12),
  }),
  z.object({ ...base, type: z.literal("gallery"), variant: z.enum(["bento", "grid", "strip", "masonry", "polaroid", "duo", "spotlight", "film"]).default("bento"), title: str(160), images: z.array(imageSchema).min(1, "Ajoutez au moins une image.").max(24) }),
  z.object({ ...base, ...display, type: z.literal("cta"), variant: z.enum(["dark", "light", "band", "card", "gold", "split", "outline", "minimal"]).default("dark"), title: z.string().trim().min(1, "Le titre est requis.").max(160), text: str(10_000), cta_label: str(60), cta_href: href }),
  z.object({ ...base, type: z.literal("faq"), variant: z.enum(["list", "split", "cards", "columns", "dark", "boxed", "numbered"]).default("list"), title: str(160), theme: str(80) }),
  z.object({
    ...base,
    type: z.literal("products"), variant: z.enum(["grid", "carousel", "duo", "compact", "bento", "staggered", "dark"]).default("grid"),
    title: str(160),
    source: z.enum(["featured", "category", "manual"]).default("featured"),
    category: str(160),
    product_ids: z.array(z.uuid()).max(24).default([]),
    limit: z.coerce.number().int().min(1).max(24).default(8),
    link_label: str(60),
    link_href: href,
  }),
  z.object({
    ...base,
    ...display,
    type: z.literal("productShowcase"),
    variant: z.enum(["split", "reverse", "immersive", "editorial", "frame", "floating", "poster", "minimal", "orbit", "banner"]).default("split"),
    eyebrow: str(80),
    title: str(160),
    text: str(10_000),
    product_id: z.string().uuid().or(z.literal("")).default(""),
    cta_label: str(60),
    cta_href: href,
  }),
  z.object({
    ...base,
    type: z.literal("featuredProducts"),
    title: str(160),
    text: str(10_000),
    product_ids: z.array(z.uuid()).max(12).default([]),
    variant: z.enum(["grid", "carousel", "spotlight", "duo", "compact", "bento", "staggered", "dark"]).default("grid"),
    columns: z.coerce.number().int().min(2).max(4).default(4),
    cta_label: str(60),
    cta_href: href,
  }),
  z.object({
    ...base,
    type: z.literal("categories"),
    title: str(160),
    variant: z.enum(["grid", "strip", "cards", "carousel", "mosaic", "list", "circles", "accordion", "banners", "pills"]).default("grid"),
    limit: z.coerce.number().int().min(1).max(24).default(6),
    link_label: str(60),
    link_href: href,
  }),
  z.object({
    ...base,
    type: z.literal("features"),
    title: str(160),
    variant: z.enum(["steps", "icons", "bento", "numbered", "split", "glow", "minimal"]).default("icons"),
    items: z
      .array(z.object({ title: z.string().trim().min(1, "Titre requis.").max(100), text: str(10_000), icon: z.enum(FEATURE_ICONS).default("check") }))
      .min(1, "Ajoutez au moins un élément.")
      .max(12),
  }),
  z.object({ ...base, type: z.literal("beforeAfter"), variant: z.enum(["side", "compare"]).default("side"), title: str(160), text: str(10_000), before_image: imageSchema.nullable().default(null), after_image: imageSchema.nullable().default(null), before_caption: str(120), after_caption: str(120), cta_label: str(60), cta_href: href }),
  z.object({ ...base, type: z.literal("thematic"), variant: z.enum(["grid", "carousel", "duo", "compact", "bento", "staggered", "dark"]).default("grid"), title: str(160), text: str(10_000), product_ids: z.array(z.uuid()).max(12).default([]), cta_label: str(60), cta_href: href }),
  z.object({ ...base, type: z.literal("process"), variant: z.enum(["cards", "timeline", "bento", "numbered", "split", "glow", "minimal"]).default("cards"), title: str(160), text: str(10_000), items: z.array(z.object({ title: z.string().trim().min(1).max(100), text: str(10_000), icon: z.enum(FEATURE_ICONS).default("check") })).min(2, "Ajoutez au moins deux étapes.").max(8) }),
  z.object({ ...base, type: z.literal("services"), variant: z.enum(["cards", "list", "bento", "numbered", "split", "glow", "minimal"]).default("cards"), title: str(160), text: str(10_000), items: z.array(z.object({ title: z.string().trim().min(1).max(100), text: str(10_000), icon: z.enum(FEATURE_ICONS).default("sparkles") })).min(1, "Ajoutez au moins un service.").max(8), cta_label: str(60), cta_href: href }),
  z.object({ ...base, type: z.literal("testimonials"), variant: z.enum(["cards", "quotes", "spotlight", "masonry", "carousel", "bubbles", "rating"]).default("cards"), title: str(160), limit: z.coerce.number().int().min(1).max(12).default(3) }),
  z.object({
    ...base,
    type: z.literal("delivery"), variant: z.enum(["map", "compact"]).default("map"),
    title: str(160),
    text: str(10_000),
    map: imageSchema.nullable().default(null),
    map_caption: str(120),
    // Drawn map: framed on the areas ("auto") or the whole of France; optional delivery radius around the first area.
    map_zoom: z.enum(["auto", "france"]).default("auto"),
    radius_km: z.coerce.number().int().min(0, "Rayon entre 0 et 500 km.").max(500, "Rayon entre 0 et 500 km.").default(0),
    areas: z.array(z.object({ city: z.string().trim().min(1).max(100), department: str(100) })).min(1, "Ajoutez au moins une zone desservie.").max(30),
    conditions: str(10_000),
    cta_label: str(60),
    cta_href: href,
  }),
  z.object({
    ...base,
    type: z.literal("packages"), variant: z.enum(["cards", "featured", "rows", "dark", "first", "outline", "duo", "carousel"]).default("cards"),
    title: str(160),
    text: str(10_000),
    packages: z.array(z.object({
      name: z.string().trim().min(1).max(100),
      description: str(300),
      product_ids: z.array(z.uuid()).max(24).default([]),
      indicative_price: str(80),
    })).min(1, "Ajoutez au moins une formule.").max(12),
    cta_label: str(60),
    cta_href: href,
  }),
  z.object({
    ...base,
    type: z.literal("advantages"), variant: z.enum(["cards", "dark", "inline", "bento", "numbered", "split", "glow", "minimal"]).default("cards"),
    title: str(160),
    items: z.array(z.object({
      title: z.string().trim().min(1).max(100),
      text: str(10_000),
      icon: z.enum(FEATURE_ICONS).default("check"),
    })).min(1, "Ajoutez au moins un avantage.").max(12),
  }),
  z.object({
    ...base,
    type: z.literal("animated"),
    variant: z.enum(["centered", "left", "bottom", "split", "card"]).default("centered"),
    effect: z.enum(["rise", "fade", "zoom", "slide", "reveal"]).default("rise"),
    // "auto" lets the presentation pick the title size.
    title_size: z.enum(["auto", "s", "m", "l", "xl"]).default("auto"),
    text_size: z.enum(["s", "m", "l"]).default("m"),
    eyebrow: str(80),
    title: z.string().trim().min(1, "Le titre est requis.").max(160),
    text: str(10_000),
    image: imageSchema.nullable().default(null),
    // Optional floating product cards (3 to 5) over the animated full-screen scene.
    floating_product_ids: z.array(z.uuid()).max(5, "5 produits flottants maximum.").default([]),
    // A looping MP4 background takes the place of the background image.
    video: videoSchema.nullable().default(null),
    overlay_style: z.enum(["auto", "flat", "gold", "light"]).default("auto"),
    overlay_opacity: z.coerce.number().int().min(0).max(100).default(100),
    height: z.enum(["screen", "large"]).default("screen"),
    // One word or short phrase per line, shown in the scrolling band.
    words: str(600),
    speed: z.enum(["slow", "normal", "fast"]).default("normal"),
    cta_label: str(60),
    cta_href: href,
  }),
  z.object({
    ...base,
    ...display,
    type: z.literal("assistant"),
    variant: z.enum(["split", "light", "centered", "card", "chat"]).default("split"),
    eyebrow: str(80),
    // "{nom}" is replaced by the assistant's name (Eric settings) in the title, text and button.
    title: z.string().trim().min(1, "Le titre est requis.").max(160),
    text: str(10_000),
    image: imageSchema.nullable().default(null),
    image_side: z.enum(["left", "right"]).default("left"),
    items: z.array(z.object({ title: z.string().trim().min(1, "Titre requis.").max(100), text: str(10_000), icon: z.enum(FEATURE_ICONS).default("sparkles") })).max(6).default([]),
    cta_label: str(60),
  }),
  z.object({
    ...base,
    type: z.literal("youtube"),
    title: str(160),
    text: str(10_000),
    url: z.string().trim().max(300).refine((v) => youtubeId(v) !== null, "Collez un lien YouTube valide (youtube.com/watch?v=… ou youtu.be/…)."),
    caption: str(300),
    variant: z.enum(["classic", "wide", "split", "dark", "framed", "short"]).default("classic"),
    // Side of the video in the "split" and "short" layouts (text on the other side).
    side: z.enum(["left", "right"]).default("left"),
  }),
  z.object({
    ...base,
    type: z.literal("pickup"),
    ...display,
    variant: z.enum(["split", "cards", "timeline", "ticket", "spotlight", "mapcard", "bento", "editorial"]).default("split"),
    title: str(160),
    text: str(10_000),
    address: z.string().trim().min(1, "L’adresse de retrait est requise.").max(300),
    // Parking, loading bay, door code…: shown under the address.
    access: str(10_000),
    show_map: z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]).default(true),
    hours: z.array(z.object({ days: z.string().trim().min(1, "Jours requis.").max(60), time: str(80) })).max(10).default([]),
    // "Comment ça marche": steps of a pickup.
    items: z.array(z.object({ title: z.string().trim().min(1, "Titre requis.").max(100), text: str(10_000), icon: z.enum(FEATURE_ICONS).default("check") })).max(8).default([]),
    cta_label: str(60),
    cta_href: href,
  }),
]);
export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block["type"];

export const contentSchema = z.object({
  title: z.string().trim().min(1, "Le titre est requis.").max(160),
  description: str(10_000),
  // Optional (default ""): snapshots published before these fields existed still parse.
  /** <title> for search engines; empty = the editorial title. The H1 always stays `title`. */
  seo_title: str(70),
  /** Search query the page targets; used by the SEO audit only. */
  focus_keyword: str(100),
  image: imageSchema.nullable().default(null),
  excerpt: str(500),
  blocks: z.array(blockSchema).max(40, "40 blocs maximum par page."),
});
export type PageContent = z.infer<typeof contentSchema>;

/** Reads stored JSON leniently: a broken snapshot renders as an empty page instead of crashing the site. */
export function readContent(value: unknown): PageContent {
  const parsed = contentSchema.safeParse(value);
  return parsed.success ? parsed.data : { title: "", description: "", seo_title: "", focus_keyword: "", image: null, excerpt: "", blocks: [] };
}

// Top-level routes already taken by the app; a free page cannot use them as its address.
export const RESERVED_SLUGS = [
  "accueil", "admin", "api", "apercu", "assistant", "auth", "blog", "catalogue", "categories", "comparer", "compte", "conditions-generales",
  "connexion", "contact", "demande-de-devis", "devis", "faq", "favicon-ico", "inscription", "mentions-legales",
  "mot-de-passe-oublie", "nouveau-mot-de-passe", "panier", "produits", "robots-txt", "sitemap-xml",
];

export const HOME_SLUG = "accueil";

export const BLOCK_LABELS: Record<BlockType, string> = {
  hero: "Bandeau principal (hero)",
  text: "Texte (avec image facultative)",
  custom: "Bloc personnalisé",
  image: "Image",
  slider: "Slider / carrousel",
  gallery: "Galerie",
  cta: "Appel à l'action",
  faq: "FAQ",
  products: "Sélection de produits",
  featuredProducts: "Produits phares",
  productShowcase: "Mise en valeur d’un produit",
  categories: "Catégories",
  features: "Étapes / engagements",
  testimonials: "Témoignages",
  beforeAfter: "Avant / Après événement",
  thematic: "Sélection thématique",
  process: "Déroulement d’une location",
  services: "Services complémentaires",
  delivery: "Zone de livraison",
  packages: "Formules événementielles",
  advantages: "Nos avantages",
  animated: "Bloc pleine page animé",
  assistant: "Présentation de l’assistant",
  youtube: "Vidéo YouTube",
  pickup: "Retrait du matériel",
};

/** Block types the AI generator may write: text-only, so nothing depends on images or catalogue ids it cannot know. */
export const AI_BLOCK_TYPES = ["hero", "text", "custom", "cta", "features", "process", "services", "advantages", "packages"] as const satisfies readonly BlockType[];

/** A new block of the given type with every field at its default (image and gallery stay invalid until a picture is picked). */
export function emptyBlock(type: BlockType): Block {
  const id = crypto.randomUUID().slice(0, 8);
  const seed: Record<BlockType, Record<string, unknown>> = {
    hero: { title: "Nouveau titre", media_mode: "image", image: null, images: [], video: null, autoplay: true, interval: 5 },
    text: {},
    custom: { title: "Mon bloc personnalisé", variant: "soft" },
    image: { image: null, caption: "" },
    slider: { title: "Découvrez nos réalisations", autoplay: true, interval: 5, slides: [{ image: null, title: "Première diapositive", text: "Ajoutez votre texte de présentation.", cta_label: "", cta_href: "" }] },
    gallery: { title: "", images: [] },
    cta: { title: "Une question ?", cta_label: "Nous contacter", cta_href: "/contact" },
    faq: {},
    products: {},
    productShowcase: { variant: "split", eyebrow: "À LA UNE", title: "Découvrez notre produit vedette", text: "Mettez en avant un produit du catalogue avec une présentation dédiée.", product_id: "", cta_label: "Découvrir le produit", cta_href: "" },
    featuredProducts: { title: "Nos produits phares", text: "Découvrez notre sélection de produits incontournables.", product_ids: [], variant: "grid", columns: 4, cta_label: "Voir tous les produits", cta_href: "/catalogue" },
    categories: {},
    features: { items: [{ title: "Élément", text: "", icon: "check" }] },
    testimonials: {},
    beforeAfter: { title: "Un événement qui prend forme", text: "Découvrez la transformation de votre espace grâce à notre matériel événementiel.", before_caption: "Avant installation", after_caption: "Après installation", cta_label: "Imaginer mon événement", cta_href: "/demande-de-devis" },
    thematic: { title: "Notre sélection pour votre événement", text: "Une sélection de matériel pour composer une ambiance cohérente.", product_ids: [], cta_label: "Voir le catalogue", cta_href: "/catalogue" },
    process: { title: "Votre location en 4 étapes", text: "Un parcours simple, de votre demande à la restitution du matériel.", items: [{ title: "Votre demande", text: "Indiquez les dates, le lieu et vos besoins.", icon: "messages" }, { title: "Votre devis", text: "Nous préparons une proposition adaptée.", icon: "check" }, { title: "Préparation", text: "Le matériel est préparé avant votre événement.", icon: "check" }, { title: "Restitution", text: "Le retour est organisé selon les modalités convenues.", icon: "calendar" }] },
    services: { title: "Les petits plus qui facilitent votre événement", text: "Complétez votre location avec des services adaptés à votre organisation.", items: [{ title: "Livraison et reprise", text: "Organisez l’acheminement et la récupération du matériel.", icon: "truck" }, { title: "Conseil personnalisé", text: "Bénéficiez de l’accompagnement de notre équipe.", icon: "headset" }, { title: "Installation", text: "Étudions ensemble vos besoins de mise en place.", icon: "sparkles" }], cta_label: "Parler de mon projet", cta_href: "/contact" },
    delivery: { title: "Notre zone de livraison", text: "Nous livrons votre matériel événementiel dans les secteurs suivants.", areas: [{ city: "Votre ville", department: "" }], conditions: "Les frais et modalités sont précisés dans votre devis.", cta_label: "Demander un devis", cta_href: "/demande-de-devis" },
    packages: { title: "Nos formules événementielles", text: "Des sélections de matériel pensées pour votre événement.", packages: [{ name: "Formule Mariage", description: "Une sélection de matériel pour votre réception.", product_ids: [], indicative_price: "" }, { name: "Formule Anniversaire", description: "Le nécessaire pour organiser votre événement.", product_ids: [], indicative_price: "" }, { name: "Formule Séminaire", description: "Une sélection adaptée à vos rencontres professionnelles.", product_ids: [], indicative_price: "" }], cta_label: "Demander un devis", cta_href: "/demande-de-devis" },
    animated: { eyebrow: "ESIL-LOCATION", title: "Votre événement, *en grand*", text: "Du matériel soigné, livré et installé pour des moments qui marquent.", height: "screen", words: "Mariages\nSéminaires\nAnniversaires\nGalas\nSoirées privées", cta_label: "Demander un devis", cta_href: "/demande-de-devis" },
    assistant: { eyebrow: "Votre assistant", title: "Une question ? *{nom}* vous répond", text: "{nom} connaît tout notre catalogue : il vous conseille le bon matériel, vérifie les disponibilités et vous aide à préparer votre devis, à toute heure.", items: [{ title: "Conseils personnalisés", text: "Décrivez votre événement, il vous propose le matériel adapté.", icon: "sparkles" }, { title: "Disponibilités", text: "Vérifiez en un instant ce qui est libre à vos dates.", icon: "calendar" }, { title: "Réponse immédiate", text: "Disponible 7 j/7, sans attente.", icon: "messages" }], cta_label: "Discuter avec {nom}" },
    youtube: { url: "" },
    pickup: { title: "Retrait du matériel", text: "Vous préférez venir chercher votre matériel ? Retrouvez ici notre adresse, nos horaires et le déroulement d’un retrait.", address: "", hours: [{ days: "Lundi – Vendredi", time: "9h00 – 18h00" }, { days: "Samedi", time: "9h00 – 12h00" }], items: [{ title: "Réservez", text: "Validez votre devis et choisissez le retrait au dépôt.", icon: "calendar" }, { title: "Recevez la confirmation", text: "Nous vous confirmons le jour et le créneau de retrait.", icon: "messages" }, { title: "Retirez votre matériel", text: "Présentez-vous au dépôt : le matériel est prêt et vérifié avec vous.", icon: "truck" }, { title: "Restituez-le", text: "Rapportez le matériel au dépôt à la date prévue.", icon: "check" }], cta_label: "Demander un devis", cta_href: "/demande-de-devis" },
    advantages: { title: "Pourquoi choisir ESIL-LOCATION ?", items: [{ title: "Matériel de qualité", text: "Du matériel sélectionné pour vos événements.", icon: "shield" }, { title: "Large choix de références", text: "Composez votre sélection parmi les références du catalogue.", icon: "star" }, { title: "Accompagnement personnalisé", text: "Notre équipe vous accompagne dans la préparation de votre projet.", icon: "headset" }, { title: "Livraison possible", text: "Les modalités sont définies selon votre adresse et votre devis.", icon: "truck" }] },
  };
  const parsed = blockSchema.safeParse({ id, type, ...seed[type] });
  return parsed.success ? parsed.data : ({ id, type, anchor: "", hidden: false, ...seed[type] } as Block);
}
