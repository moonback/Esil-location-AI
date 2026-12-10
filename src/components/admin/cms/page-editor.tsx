"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  ArrowDown, ArrowUp, BadgeCheck, Bot, CalendarDays, Check, Clapperboard, ChevronDown, ChevronsDownUp, ChevronsUpDown, Copy, Eye, EyeOff, GalleryHorizontal, GripVertical,
  Headset, Image as ImageIcon, LayoutGrid, ListOrdered, MapPin, Megaphone, MessageCircleQuestion, MessagesSquare, PackageCheck, PanelTop, Plus, Quote,
  Search, Send, ShieldCheck, ShoppingBag, Sparkles, SplitSquareHorizontal, Star, Tags, Trash2, SquarePlay, Store, Truck, Type, Wand2, X, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { publishPage, savePageDraft } from "@/app/actions/admin-cms";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { cn } from "@/lib/utils";
import { BLOCK_LABELS, emptyBlock, FEATURE_ICONS, type Block, type BlockType, type CmsImage, type PageContent } from "@/lib/cms/schema";
import { AiBlockDialog } from "./ai-block-dialog";
import { MediaPicker, type MediaItem } from "./media-picker";
import { VideoPicker, type VideoItem } from "./video-picker";

type Loose = Record<string, unknown>;
type Kind = "text" | "textarea" | "richtext" | "href" | "number" | "select" | "image" | "optionalImage" | "optionalVideo" | "images" | "slides" | "items" | "products" | "product" | "category" | "theme" | "deliveryAreas" | "packages" | "hours";
type FieldDef = { key: string; label: string; kind: Kind; options?: [string, string][]; hint?: string; when?: (b: Loose) => boolean };

export type EditorOptions = {
  media: MediaItem[];
  videos: VideoItem[];
  products: { id: string; name: string }[];
  categories: { slug: string; name: string }[];
  themes: string[];
};

const RICH_HINT = "Utilisez la barre d’outils pour mettre en gras, italique, souligner, ajouter un titre, des listes ou un lien.";
const link = (prefix: string, what: string): FieldDef[] => [
  { key: `${prefix}_label`, label: `Texte du ${what}`, kind: "text" },
  { key: `${prefix}_href`, label: `Lien du ${what}`, kind: "href" },
];
const display: FieldDef[] = [
  { key: "effect", label: "Effet d’apparition", kind: "select", options: [["auto", "Par défaut"], ["rise", "Montée douce"], ["fade", "Fondu"], ["zoom", "Zoom"], ["slide", "Glissement latéral"], ["reveal", "Dévoilement (masque)"]] },
  { key: "title_size", label: "Taille du titre", kind: "select", options: [["auto", "Automatique (selon la présentation)"], ["s", "Petite"], ["m", "Moyenne"], ["l", "Grande"], ["xl", "Très grande"]] },
  { key: "text_size", label: "Taille du texte", kind: "select", options: [["auto", "Automatique"], ["s", "Petite"], ["m", "Normale"], ["l", "Grande"]] },
];

const FIELDS: Record<BlockType, FieldDef[]> = {
  hero: [
    { key: "variant", label: "Présentation", kind: "select", options: [["overlay", "Texte sur le média"], ["centered", "Texte centré sur le média"], ["split", "Texte + média côte à côte"], ["bottom", "Texte en bas du média"], ["minimal", "Typographique (média en dessous)"], ["reverse", "Média + texte côte à côte (inversé)"], ["boxed", "Encadré arrondi"], ["glass", "Texte sur carte vitrée"]] },
    ...display,
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text", hint: "Entourez un mot d'astérisques (*mot*) pour l'afficher en doré." },
    { key: "text", label: "Texte", kind: "richtext" },
    { key: "media_mode", label: "Type de média du bandeau", kind: "select", options: [["image", "Image de fond"], ["carousel", "Images du carrousel"], ["video", "Vidéo MP4"]] },
    { key: "image", label: "Image de fond", kind: "optionalImage", when: (b) => !b.media_mode || b.media_mode === "image" },
    { key: "images", label: "Images du carrousel (10 maximum)", kind: "images", when: (b) => b.media_mode === "carousel" },
    { key: "video", label: "Vidéo MP4", kind: "optionalVideo", when: (b) => b.media_mode === "video" },
    { key: "autoplay", label: "Lecture automatique", kind: "select", options: [["true", "Activée"], ["false", "Désactivée"]], when: (b) => b.media_mode === "carousel" || b.media_mode === "video" },
    { key: "interval", label: "Durée par image (secondes)", kind: "number", hint: "De 3 à 12 secondes.", when: (b) => b.media_mode === "carousel" },
    { key: "overlay_opacity", label: "Intensité de l’overlay (%)", kind: "number", hint: "0 % : aucun voile · 100 % : voile actuel complet." },
    ...link("primary", "bouton principal"),
    ...link("secondary", "bouton secondaire"),
  ],
  custom: [
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text" },
    { key: "body", label: "Contenu", kind: "richtext", hint: RICH_HINT },
    { key: "image", label: "Image", kind: "optionalImage" },
    { key: "image_side", label: "Position de l’image", kind: "select", options: [["left", "À gauche"], ["right", "À droite"]], when: (b) => !!b.image },
    { key: "variant", label: "Style du bloc", kind: "select", options: [["plain", "Classique"], ["soft", "Fond clair"], ["dark", "Fond sombre"]] },
    ...link("cta", "bouton"),
  ],
  text: [
    { key: "variant", label: "Présentation", kind: "select", options: [["image-left", "Image à gauche · texte à droite"], ["image-right", "Texte à gauche · image à droite"], ["image-top", "Image au-dessus · texte en dessous"], ["classic", "Classique"], ["centered", "Centrée (ancienne présentation)"], ["highlight", "Encadré mis en valeur"]] },
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text" },
    { key: "body", label: "Texte", kind: "richtext", hint: RICH_HINT },
    { key: "image", label: "Image", kind: "optionalImage" },
    { key: "image_side", label: "Position de l'image", kind: "select", options: [["left", "À gauche"], ["right", "À droite"]], when: (b) => !!b.image && !["centered", "image-top", "image-left", "image-right"].includes(String(b.variant)) },
    ...link("cta", "bouton"),
  ],
  image: [
    { key: "variant", label: "Présentation", kind: "select", options: [["contained", "Classique arrondie"], ["full", "Bord à bord"], ["framed", "Encadrée (cadre doré)"], ["polaroid", "Tirage photo (polaroid)"], ["dark", "Fond sombre"], ["wide", "Panoramique"], ["overlay", "Légende sur l’image"], ["portrait", "Portrait (format vertical)"]] },
    { key: "image", label: "Image", kind: "image" },
    { key: "caption", label: "Légende", kind: "text" },
  ],
  slider: [
    { key: "variant", label: "Présentation", kind: "select", options: [["overlay", "Texte sur l’image"], ["split", "Texte à gauche, image à droite"], ["centered", "Texte centré sur l’image"], ["fade", "Fondu enchaîné"], ["progress", "Fondu + barres de progression"], ["thumbs", "Fondu + miniatures"], ["reverse", "Image à gauche, texte à droite"], ["dark", "Côte à côte sur fond sombre"]] },
    { key: "title", label: "Titre de section", kind: "text" },
    { key: "autoplay", label: "Défilement automatique", kind: "select", options: [["true", "Activé"], ["false", "Désactivé"]] },
    { key: "interval", label: "Intervalle (secondes)", kind: "number" },
    { key: "slides", label: "Diapositives", kind: "slides" },
  ],
  gallery: [
    { key: "variant", label: "Présentation", kind: "select", options: [["bento", "Mosaïque (première photo en grand)"], ["grid", "Grille régulière"], ["strip", "Défilement horizontal"], ["masonry", "Mur de photos (colonnes)"], ["polaroid", "Tirages photo inclinés"], ["duo", "Deux grandes colonnes"], ["spotlight", "Grande photo + vignettes"], ["film", "Pellicule sur fond sombre"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "images", label: "Images", kind: "images" },
  ],
  cta: [
    { key: "variant", label: "Présentation", kind: "select", options: [["dark", "Fond sombre centré"], ["light", "Fond clair centré"], ["band", "Bande compacte (texte + bouton)"], ["card", "Carte sombre flottante"], ["gold", "Fond doré"], ["split", "Grand titre + texte à droite"], ["outline", "Encadré à coins dorés"], ["minimal", "Épuré (lien souligné)"]] },
    ...display,
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Texte", kind: "richtext" },
    ...link("cta", "bouton"),
  ],
  faq: [
    { key: "variant", label: "Présentation", kind: "select", options: [["list", "Liste simple"], ["split", "Deux colonnes (titre à gauche)"], ["cards", "Cartes (réponses visibles)"], ["columns", "Questions sur deux colonnes"], ["dark", "Fond sombre"], ["boxed", "Questions encadrées séparées"], ["numbered", "Questions numérotées"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "theme", label: "Thème", kind: "theme", hint: "Les questions se gèrent dans Contenus › FAQ." },
  ],
  products: [
    { key: "variant", label: "Présentation", kind: "select", options: [["grid", "Grille"], ["carousel", "Carrousel horizontal"], ["duo", "Deux grandes colonnes"], ["compact", "Grille compacte (5 colonnes)"], ["bento", "Mosaïque (premier produit en grand)"], ["staggered", "Grille en escalier"], ["dark", "Grille sur panneau sombre"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "source", label: "Produits affichés", kind: "select", options: [["featured", "Produits mis en avant"], ["category", "Une catégorie"], ["manual", "Sélection manuelle"]] },
    { key: "category", label: "Catégorie", kind: "category", when: (b) => b.source === "category" },
    { key: "product_ids", label: "Produits (dans l'ordre d'affichage)", kind: "products", when: (b) => b.source === "manual" },
    { key: "limit", label: "Nombre maximum", kind: "number" },
    ...link("link", "lien"),
  ],
  productShowcase: [
    { key: "variant", label: "Présentation", kind: "select", options: [["split", "01 · Éditorial côte à côte"], ["reverse", "02 · Image à gauche"], ["immersive", "03 · Immersif plein cadre"], ["editorial", "04 · Typographie éditoriale"], ["frame", "05 · Cadre décalé"], ["floating", "06 · Carte flottante vitrée"], ["poster", "07 · Affiche panoramique"], ["minimal", "08 · Minimaliste"], ["orbit", "09 · Scène orbitale"], ["banner", "10 · Bandeau horizontal"]] },
    ...display,
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre de présentation", kind: "text" },
    { key: "text", label: "Texte de présentation", kind: "richtext", hint: RICH_HINT },
    { key: "product_id", label: "Produit à mettre en avant", kind: "product" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien personnalisé (facultatif)", kind: "href", hint: "Laissez vide pour utiliser automatiquement la fiche du produit." },
  ],
  featuredProducts: [
    { key: "title", label: "Titre de section", kind: "text" },
    { key: "text", label: "Texte d’introduction", kind: "richtext" },
    { key: "product_ids", label: "Produits phares (dans l'ordre d'affichage)", kind: "products" },
    { key: "variant", label: "Présentation", kind: "select", options: [["grid", "Grille de cartes"], ["carousel", "Carrousel horizontal"], ["spotlight", "Produit vedette + sélection"], ["duo", "Deux grandes colonnes"], ["compact", "Grille compacte (5 colonnes)"], ["bento", "Mosaïque (premier produit en grand)"], ["staggered", "Grille en escalier"], ["dark", "Grille sur panneau sombre"]] },
    { key: "columns", label: "Colonnes (grille)", kind: "select", options: [["2", "2 colonnes"], ["3", "3 colonnes"], ["4", "4 colonnes"]], when: (b) => b.variant === "grid" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  categories: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "variant", label: "Présentation", kind: "select", options: [["grid", "Vignettes avec images"], ["strip", "Bandeau d'icônes"], ["cards", "Cartes avec description"], ["carousel", "Carrousel horizontal"], ["mosaic", "Mosaïque (catégorie vedette)"], ["list", "Liste éditoriale numérotée"], ["circles", "Pastilles rondes"], ["accordion", "Panneaux extensibles (6 max)"], ["banners", "Bandeaux alternés image/texte"], ["pills", "Étiquettes compactes"]] },
    { key: "limit", label: "Nombre maximum", kind: "number" },
    ...link("link", "lien"),
  ],
  features: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "variant", label: "Présentation", kind: "select", options: [["steps", "Étapes numérotées (fond sombre)"], ["icons", "Liste avec icônes"], ["bento", "Mosaïque (premier élément en grand)"], ["numbered", "Grands numéros"], ["split", "Titre fixe + liste"], ["glow", "Cartes lumineuses (fond sombre)"], ["minimal", "Icônes centrées épurées"]] },
    { key: "items", label: "Éléments", kind: "items" },
  ],
  beforeAfter: [
    { key: "variant", label: "Présentation", kind: "select", options: [["side", "Côte à côte"], ["compare", "Comparateur à glisser"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "before_image", label: "Photo avant", kind: "optionalImage" },
    { key: "before_caption", label: "Légende avant", kind: "text" },
    { key: "after_image", label: "Photo après", kind: "optionalImage" },
    { key: "after_caption", label: "Légende après", kind: "text" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  thematic: [
    { key: "variant", label: "Présentation", kind: "select", options: [["grid", "Grille"], ["carousel", "Carrousel horizontal"], ["duo", "Deux grandes colonnes"], ["compact", "Grille compacte (5 colonnes)"], ["bento", "Mosaïque (premier produit en grand)"], ["staggered", "Grille en escalier"], ["dark", "Grille sur panneau sombre"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "product_ids", label: "Produits de la sélection", kind: "products" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  process: [
    { key: "variant", label: "Présentation", kind: "select", options: [["cards", "Cartes sur fond sombre"], ["timeline", "Frise verticale (fond clair)"], ["bento", "Mosaïque (premier élément en grand)"], ["numbered", "Grands numéros"], ["split", "Titre fixe + liste"], ["glow", "Cartes lumineuses (fond sombre)"], ["minimal", "Icônes centrées épurées"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "items", label: "Étapes", kind: "items" },
  ],
  services: [
    { key: "variant", label: "Présentation", kind: "select", options: [["cards", "Cartes"], ["list", "Liste à icônes sur deux colonnes"], ["bento", "Mosaïque (premier élément en grand)"], ["numbered", "Grands numéros"], ["split", "Titre fixe + liste"], ["glow", "Cartes lumineuses (fond sombre)"], ["minimal", "Icônes centrées épurées"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "items", label: "Services", kind: "items" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  testimonials: [
    { key: "variant", label: "Présentation", kind: "select", options: [["cards", "Cartes"], ["quotes", "Grandes citations (fond sombre)"], ["spotlight", "Avis vedette + sélection"], ["masonry", "Mur d’avis (colonnes)"], ["carousel", "Carrousel horizontal"], ["bubbles", "Bulles de discussion"], ["rating", "Note moyenne + avis"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "limit", label: "Nombre maximum", kind: "number", hint: "Seuls les témoignages publiés avec l'accord du client s'affichent." },
  ],
  delivery: [
    { key: "variant", label: "Présentation", kind: "select", options: [["map", "Carte + liste des secteurs"], ["compact", "Compacte (secteurs en pastilles)"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "areas", label: "Villes et départements desservis", kind: "deliveryAreas", hint: "Chaque ville est placée automatiquement sur la carte. Indiquez le département (ex. 78) pour éviter les homonymes." },
    { key: "map_zoom", label: "Cadrage de la carte", kind: "select", options: [["auto", "Zoom sur vos secteurs"], ["france", "Toute la France"]], when: (b) => b.variant !== "compact" && !b.map },
    { key: "radius_km", label: "Rayon de livraison (km)", kind: "number", hint: "Cercle tracé autour de la première ville de la liste. 0 = aucun cercle.", when: (b) => b.variant !== "compact" && !b.map },
    { key: "map", label: "Image à la place de la carte (facultatif)", kind: "optionalImage", hint: "Laissez vide pour afficher la carte automatique de vos secteurs.", when: (b) => b.variant !== "compact" },
    { key: "map_caption", label: "Légende de la carte", kind: "text", when: (b) => b.variant !== "compact" },
    { key: "conditions", label: "Conditions de livraison", kind: "richtext" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  packages: [
    { key: "variant", label: "Présentation", kind: "select", options: [["cards", "Cartes"], ["featured", "Formule du milieu mise en avant"], ["rows", "Formules en lignes"], ["dark", "Cartes sombres"], ["first", "Première formule mise en avant"], ["outline", "Cartes à bordure dorée"], ["duo", "Deux colonnes"], ["carousel", "Carrousel horizontal"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "packages", label: "Formules", kind: "packages" },
    { key: "cta_label", label: "Texte des boutons", kind: "text" },
    { key: "cta_href", label: "Lien des boutons", kind: "href" },
  ],
  advantages: [
    { key: "variant", label: "Présentation", kind: "select", options: [["cards", "Cartes"], ["dark", "Cartes sur fond sombre"], ["inline", "Bandeau compact"], ["bento", "Mosaïque (premier élément en grand)"], ["numbered", "Grands numéros"], ["split", "Titre fixe + liste"], ["glow", "Cartes lumineuses (fond sombre)"], ["minimal", "Icônes centrées épurées"]] },
    { key: "title", label: "Titre", kind: "text" },
    { key: "items", label: "Avantages", kind: "items" },
  ],
  animated: [
    { key: "variant", label: "Présentation", kind: "select", options: [["centered", "Centrée"], ["left", "Alignée à gauche"], ["bottom", "Affiche (titre en bas)"], ["split", "Texte + image encadrée"], ["card", "Carte vitrée centrée"]] },
    { key: "effect", label: "Effet d’apparition", kind: "select", options: [["rise", "Montée douce"], ["fade", "Fondu"], ["zoom", "Zoom"], ["slide", "Glissement latéral"], ["reveal", "Dévoilement (masque)"]] },
    { key: "title_size", label: "Taille du titre", kind: "select", options: [["auto", "Automatique (selon la présentation)"], ["s", "Petite"], ["m", "Moyenne"], ["l", "Grande"], ["xl", "Très grande"]] },
    { key: "text_size", label: "Taille du texte", kind: "select", options: [["s", "Petite"], ["m", "Normale"], ["l", "Grande"]] },
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text", hint: "Entourez un mot d'astérisques (*mot*) pour l'afficher en doré animé." },
    { key: "text", label: "Texte", kind: "richtext" },
    { key: "image", label: "Image (facultative)", kind: "optionalImage", hint: "En fond, ou encadrée à droite en présentation « Texte + image ». Sans image ni vidéo, un fond sombre aux reflets dorés animés s'affiche." },
    { key: "floating_product_ids", label: "Produits flottants (3 à 5)", kind: "products", hint: "Ajoutez jusqu'à 5 produits du catalogue. Leurs photos flottent dans la scène avec une bulle affichant le tarif par jour." },
    { key: "video", label: "Vidéo MP4 de fond (facultative)", kind: "optionalVideo", hint: "Lue en boucle, sans le son. Elle remplace l’image de fond (l’image reste encadrée en « Texte + image »). Visez un fichier léger (moins de 10 Mo)." },
    { key: "overlay_style", label: "Style de l’overlay", kind: "select", options: [["auto", "Automatique (selon la présentation)"], ["flat", "Voile sombre uniforme"], ["gold", "Dégradé sombre et doré"], ["light", "Vignettage léger"]], when: (b) => !!b.video || !!b.image },
    { key: "overlay_opacity", label: "Intensité de l’overlay (%)", kind: "number", hint: "0 % : aucun voile · 100 % : voile complet. Gardez assez de voile pour que le texte reste lisible.", when: (b) => !!b.video || !!b.image },
    { key: "height", label: "Hauteur", kind: "select", options: [["screen", "Plein écran"], ["large", "Grande section"]] },
    { key: "words", label: "Mots défilants", kind: "textarea", hint: "Un mot ou une courte expression par ligne. Laissez vide pour masquer le bandeau." },
    { key: "speed", label: "Vitesse de défilement", kind: "select", options: [["slow", "Lente"], ["normal", "Normale"], ["fast", "Rapide"]], when: (b) => typeof b.words === "string" && b.words.trim() !== "" },
    ...link("cta", "bouton"),
  ],
  assistant: [
    { key: "variant", label: "Présentation", kind: "select", options: [["split", "Portrait + texte (fond sombre)"], ["light", "Portrait + texte (fond clair)"], ["centered", "Centrée (portrait au-dessus)"], ["card", "Carte encadrée"], ["chat", "Aperçu de discussion"]] },
    ...display,
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text", hint: "« {nom} » affiche le nom de l’assistant ; entourez un mot d'astérisques (*mot*) pour l'afficher en doré animé." },
    { key: "text", label: "Texte", kind: "richtext" },
    { key: "image", label: "Image / portrait de l’assistant", kind: "optionalImage", hint: "Idéalement carrée. Sans image, une icône d’assistant s’affiche." },
    { key: "image_side", label: "Position de l’image", kind: "select", options: [["left", "À gauche"], ["right", "À droite"]], when: (b) => b.variant !== "centered" },
    { key: "items", label: "Ce que l’assistant sait faire (6 maximum)", kind: "items", hint: "En « Aperçu de discussion », chaque élément s’affiche comme un message de l’assistant." },
    { key: "cta_label", label: "Texte du bouton", kind: "text", hint: "Le bouton ouvre la discussion avec l’assistant. Le bloc est masqué si l’assistant n’est pas activé sur le site." },
  ],
  pickup: [
    { key: "variant", label: "Présentation", kind: "select", options: [["split", "Infos + carte côte à côte"], ["cards", "Trois cartes (adresse, horaires, étapes)"], ["timeline", "Frise verticale animée"], ["ticket", "Bon de retrait (ticket)"], ["spotlight", "Projecteur sur fond sombre"], ["mapcard", "Grande carte + fiche flottante"], ["bento", "Mosaïque (adresse, horaires, carte, étapes)"], ["editorial", "Éditoriale épurée"]] },
    ...display,
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "address", label: "Adresse de retrait", kind: "textarea", hint: "Adresse complète (ex. 12 rue de la Paroisse, 78000 Versailles) : elle est placée sur la carte et sert au lien « Itinéraire »." },
    { key: "access", label: "Informations d’accès", kind: "richtext", hint: "Facultatif : parking, quai de chargement, code d’accès…" },
    { key: "show_map", label: "Carte", kind: "select", options: [["true", "Afficher la carte"], ["false", "Masquer la carte"]], when: (b) => ["split", "mapcard", "bento"].includes(String(b.variant)) },
    { key: "hours", label: "Horaires de retrait", kind: "hours" },
    { key: "items", label: "Comment ça marche (étapes)", kind: "items" },
    ...link("cta", "bouton"),
  ],
  youtube: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "richtext" },
    { key: "url", label: "Lien de la vidéo YouTube", kind: "text", hint: "Copiez l’adresse de la vidéo, ex. https://www.youtube.com/watch?v=… ou https://youtu.be/…" },
    { key: "caption", label: "Légende", kind: "text" },
    { key: "variant", label: "Présentation", kind: "select", options: [["classic", "Classique centrée"], ["wide", "Grande largeur"], ["split", "Vidéo + texte côte à côte"], ["dark", "Cinéma (fond sombre)"], ["framed", "Encadrée (cadre doré)"], ["short", "Format vertical (Shorts) + texte"]] },
    { key: "side", label: "Position de la vidéo", kind: "select", options: [["left", "À gauche"], ["right", "À droite"]], when: (b) => b.variant === "split" || b.variant === "short" },
  ],
};
const ANCHOR: FieldDef = { key: "anchor", label: "Ancre", kind: "text", hint: "Facultatif : permet un lien direct vers ce bloc, ex. /#a-propos." };
const selectCls = "border-input h-9 w-full rounded-md border bg-white px-2 text-sm";

/** Icon and one-line description shown in the block list and the block picker. */
const BLOCK_META: Record<BlockType, { icon: LucideIcon; hint: string }> = {
  hero: { icon: PanelTop, hint: "Grand bandeau d'ouverture avec image et boutons." },
  text: { icon: Type, hint: "Paragraphes mis en forme, image facultative." },
  custom: { icon: Wand2, hint: "Texte et image sur fond classique, clair ou sombre." },
  image: { icon: ImageIcon, hint: "Une image pleine largeur avec légende." },
  slider: { icon: GalleryHorizontal, hint: "Carrousel complet avec images, textes, boutons et défilement automatique." },
  gallery: { icon: GalleryHorizontal, hint: "Grille de photos." },
  cta: { icon: Megaphone, hint: "Bandeau sombre avec un bouton d'action." },
  faq: { icon: MessageCircleQuestion, hint: "Questions fréquentes d'un thème." },
  products: { icon: ShoppingBag, hint: "Produits mis en avant, d'une catégorie ou choisis." },
  productShowcase: { icon: Star, hint: "Met en valeur un produit unique avec dix présentations visuelles." },
  featuredProducts: { icon: Star, hint: "Sélection manuelle de produits phares avec plusieurs présentations." },
  categories: { icon: LayoutGrid, hint: "Vignettes, cartes, carrousel, mosaïque ou bandeau des catégories." },
  features: { icon: ListOrdered, hint: "Étapes numérotées ou engagements avec icônes." },
  testimonials: { icon: Quote, hint: "Avis clients publiés." },
  beforeAfter: { icon: SplitSquareHorizontal, hint: "Deux photos côte à côte : avant et après." },
  thematic: { icon: Tags, hint: "Sélection de produits autour d'un thème." },
  process: { icon: CalendarDays, hint: "Le déroulement d'une location en étapes." },
  services: { icon: Sparkles, hint: "Services complémentaires en cartes." },
  delivery: { icon: MapPin, hint: "Carte et liste des zones desservies." },
  packages: { icon: PackageCheck, hint: "Formules avec produits inclus et prix indicatif." },
  advantages: { icon: BadgeCheck, hint: "Vos points forts en cartes à icônes." },
  animated: { icon: Clapperboard, hint: "Section pleine largeur entièrement animée : fond vivant, titre doré et mots défilants." },
  assistant: { icon: Bot, hint: "Présente l’assistant avec son image, ses atouts et un bouton pour discuter, le tout animé." },
  pickup: { icon: Store, hint: "Adresse du dépôt, horaires de retrait, carte et étapes « comment ça marche »." },
  youtube: { icon: SquarePlay, hint: "Une vidéo YouTube intégrée : centrée, large, avec texte, cinéma, encadrée ou verticale." },
};

// Mirrors the ICONS map of components/cms/blocks.tsx (a server file, not importable here).
const ITEM_ICONS: Record<(typeof FEATURE_ICONS)[number], LucideIcon> = { check: Check, shield: ShieldCheck, messages: MessagesSquare, truck: Truck, headset: Headset, star: Star, calendar: CalendarDays, sparkles: Sparkles };

/** Returns a copy of `list` with the item at `from` moved to `to` (out-of-range moves are ignored). */
function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

function BlockPicker({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (open: boolean) => void; onPick: (type: BlockType) => void }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const types = (Object.keys(BLOCK_LABELS) as BlockType[]).filter((t) => !needle || `${BLOCK_LABELS[t]} ${BLOCK_META[t].hint}`.toLowerCase().includes(needle));
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setQ(""); }}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Ajouter un bloc</DialogTitle>
          <DialogDescription>Choisissez le type de section à insérer dans la page.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
          <Input type="search" autoFocus aria-label="Rechercher un type de bloc" placeholder="Rechercher (texte, produits, FAQ…)" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        {types.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">Aucun type de bloc ne correspond.</p>
        ) : (
          <ul className="grid max-h-[60vh] gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {types.map((t) => {
              const Icon = BLOCK_META[t].icon;
              return (
                <li key={t}>
                  <button
                    type="button"
                    onClick={() => onPick(t)}
                    className="group hover:border-brass/60 hover:bg-linen/50 focus-visible:ring-brass flex h-full w-full items-start gap-3 rounded-xl border bg-white p-3 text-left transition-[background-color,border-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98] motion-reduce:transition-none"
                  >
                    <span className="bg-linen text-brass-deep group-hover:bg-ink group-hover:text-brass grid size-9 shrink-0 place-items-center rounded-lg transition-colors duration-150"><Icon className="size-4" aria-hidden /></span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{BLOCK_LABELS[t]}</span>
                      <span className="text-muted-foreground mt-0.5 block text-xs leading-5">{BLOCK_META[t].hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Gap between two blocks that reveals an "insert here" button on hover or keyboard focus. */
function InsertSlot({ onClick }: { onClick: () => void }) {
  return (
    <div className="group/slot relative flex h-4 items-center justify-center">
      <span className="bg-brass/60 absolute inset-x-6 top-1/2 h-px opacity-0 transition-opacity duration-150 group-focus-within/slot:opacity-100 group-hover/slot:opacity-100" aria-hidden />
      <button
        type="button"
        onClick={onClick}
        className="border-brass/60 text-brass-deep focus-visible:ring-brass relative flex items-center gap-1 rounded-full border bg-white px-2.5 py-0.5 text-xs font-medium opacity-0 shadow-sm transition-[opacity,transform] duration-150 ease-out group-hover/slot:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none"
      >
        <Plus className="size-3" aria-hidden /> Insérer ici
      </button>
    </div>
  );
}

/** Small up/down/remove controls for one row of a repeatable list. */
function RowActions({ index, count, label, onMove, onRemove }: { index: number; count: number; label: string; onMove: (to: number) => void; onRemove: () => void }) {
  return (
    <span className="flex shrink-0 items-center">
      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Monter ${label}`} disabled={index === 0} onClick={() => onMove(index - 1)}><ArrowUp /></Button>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Descendre ${label}`} disabled={index === count - 1} onClick={() => onMove(index + 1)}><ArrowDown /></Button>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Supprimer ${label}`} onClick={onRemove}><Trash2 /></Button>
    </span>
  );
}

function Thumb({ image }: { image: CmsImage }) {
  return (
    <span className="bg-linen relative block h-16 w-24 shrink-0 overflow-hidden rounded-md border">
      <Image src={image.url} alt="" fill sizes="96px" className="object-cover" style={{ objectPosition: image.focus }} />
    </span>
  );
}

function ImageField({ label, value, onChange, nullable, media, error }: { label: string; value: CmsImage | null; onChange: (v: CmsImage | null) => void; nullable: boolean; media: MediaItem[]; error?: string }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{label}{nullable && <span className="text-muted-foreground font-normal"> (facultatif)</span>}</legend>
      {value ? (
        <div className="flex items-start gap-3">
          <Thumb image={value} />
          <div className="flex-1 space-y-2">
            <Input aria-label={`${label} : texte alternatif`} value={value.alt} maxLength={200} onChange={(e) => onChange({ ...value, alt: e.target.value })} />
            <div className="flex gap-1">
              <MediaPicker media={media} onPick={onChange} trigger={<Button type="button" variant="outline" size="sm">Changer</Button>} />
              {nullable && <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>Retirer</Button>}
            </div>
          </div>
        </div>
      ) : (
        <MediaPicker media={media} onPick={onChange} trigger={<Button type="button" variant="outline" size="sm">Choisir une image</Button>} />
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </fieldset>
  );
}

function BlockFields({ block, onChange, errors, opts }: { block: Loose; onChange: (b: Loose) => void; errors: (key: string) => string | undefined; opts: EditorOptions }) {
  const set = (key: string, value: unknown) => onChange({ ...block, [key]: value });
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[...FIELDS[block.type as BlockType], ANCHOR].filter((f) => !f.when || f.when(block)).map((f) => {
        const value = block[f.key];
        const err = errors(f.key);
        const wide = ["textarea", "richtext", "image", "optionalImage", "optionalVideo", "images", "slides", "items", "products", "deliveryAreas", "packages", "hours"].includes(f.kind) ? "md:col-span-2" : undefined;
        switch (f.kind) {
          case "image":
          case "optionalImage":
            return <div key={f.key} className={wide}><ImageField label={f.label} value={(value as CmsImage | null) ?? null} nullable={f.kind === "optionalImage"} onChange={(v) => set(f.key, v)} media={opts.media} error={err ?? errors(`${f.key}.alt`) ?? errors(`${f.key}.url`)} /></div>;
          case "optionalVideo": {
            const video = (value as { url: string; alt: string } | null) ?? null;
            return <fieldset key={f.key} className={"space-y-2 " + (wide ?? "")}>
              <legend className="text-sm font-medium">{f.label} <span className="text-muted-foreground font-normal">(facultatif)</span></legend>
              {video ? <div className="flex flex-wrap items-start gap-3">
                <video src={video.url} controls muted playsInline preload="metadata" className="aspect-video w-48 rounded-md bg-black object-contain" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Input aria-label="Description de la vidéo" value={video.alt} maxLength={200} onChange={(e) => set(f.key, { ...video, alt: e.target.value })} />
                  <Button type="button" variant="ghost" size="sm" onClick={() => set(f.key, null)}>Retirer la vidéo</Button>
                </div>
              </div> : <VideoPicker videos={opts.videos} onPick={(v) => set(f.key, v)} trigger={<Button type="button" variant="outline" size="sm"><Plus /> Choisir une vidéo</Button>} />}
              {err && <p className="text-destructive text-sm">{err}</p>}
            </fieldset>;
          }
          case "images": {
            const list = (value as CmsImage[]) ?? [];
            return (
              <fieldset key={f.key} className={`${wide} space-y-2`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                <ul className="flex flex-wrap gap-3">
                  {list.map((img, i) => (
                    <li key={i} className="w-28 space-y-1">
                      <Thumb image={img} />
                      <RowActions index={i} count={list.length} label={`l’image ${i + 1}`} onMove={(to) => set(f.key, moveItem(list, i, to))} onRemove={() => set(f.key, list.filter((_, j) => j !== i))} />
                    </li>
                  ))}
                </ul>
                <MediaPicker media={opts.media} onPick={(img) => set(f.key, [...list, img])} trigger={<Button type="button" variant="outline" size="sm" disabled={list.length >= (block.type === "hero" ? 10 : 24)}><Plus /> Ajouter une image</Button>} />
                {block.type === "hero" && <p className="text-muted-foreground text-xs">{list.length}/10 images sélectionnées.</p>}
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "slides": {
            const slides = (value as { image: CmsImage | null; title: string; text: string; cta_label: string; cta_href: string }[]) ?? [];
            const updateSlide = (i: number, patch: object) => set(f.key, slides.map((slide, j) => j === i ? { ...slide, ...patch } : slide));
            return (
              <fieldset key={f.key} className={`${wide} space-y-3`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {slides.map((slide, i) => (
                  <div key={i} className="space-y-3 rounded-xl border bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">Diapositive {i + 1}</p>
                      <RowActions index={i} count={slides.length} label={`la diapositive ${i + 1}`} onMove={(to) => set(f.key, moveItem(slides, i, to))} onRemove={() => set(f.key, slides.filter((_, j) => j !== i))} />
                    </div>
                    <ImageField label="Image" value={slide.image} nullable={false} onChange={(image) => updateSlide(i, { image })} media={opts.media} error={errors(`${f.key}.${i}.image`)} />
                    <Input aria-label={`Titre de la diapositive ${i + 1}`} placeholder="Titre" value={slide.title} onChange={(e) => updateSlide(i, { title: e.target.value })} />
                    <RichTextEditor value={slide.text} onChange={(text) => updateSlide(i, { text })} onBlur={() => undefined} />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input aria-label="Texte du bouton" placeholder="Texte du bouton (facultatif)" value={slide.cta_label} onChange={(e) => updateSlide(i, { cta_label: e.target.value })} />
                      <Input aria-label="Lien du bouton" placeholder="Lien du bouton" value={slide.cta_href} onChange={(e) => updateSlide(i, { cta_href: e.target.value })} />
                    </div>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={slides.length >= 12} onClick={() => set(f.key, [...slides, { image: null, title: "", text: "", cta_label: "", cta_href: "" }])}><Plus /> Ajouter une diapositive</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "items": {
            const items = (value as { title: string; text: string; icon: string }[]) ?? [];
            const setItem = (i: number, patch: object) => set(f.key, items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
            return (
              <fieldset key={f.key} className={`${wide} space-y-2`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {items.map((it, i) => {
                  const ItemIcon = ITEM_ICONS[it.icon as keyof typeof ITEM_ICONS] ?? Check;
                  return (
                    <div key={i} className="bg-muted/40 grid items-center gap-2 rounded-lg border p-2 sm:grid-cols-[2.25rem_1fr_2fr_8rem_auto]">
                      <span className="bg-ink text-brass hidden size-9 place-items-center rounded-lg sm:grid" aria-hidden><ItemIcon className="size-4" /></span>
                      <Input aria-label={`Élément ${i + 1} : titre`} placeholder="Titre" value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} aria-invalid={!!errors(`${f.key}.${i}.title`)} className="bg-white" />
                      <div className="sm:col-span-2"><RichTextEditor value={it.text} onChange={(text) => setItem(i, { text })} onBlur={() => undefined} /></div>
                      <select aria-label={`Élément ${i + 1} : icône`} value={it.icon} onChange={(e) => setItem(i, { icon: e.target.value })} className={selectCls}>
                        {FEATURE_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
                      </select>
                      <RowActions index={i} count={items.length} label={`l'élément ${i + 1}`} onMove={(to) => set(f.key, moveItem(items, i, to))} onRemove={() => set(f.key, items.filter((_, j) => j !== i))} />
                    </div>
                  );
                })}
                <Button type="button" variant="outline" size="sm" onClick={() => set(f.key, [...items, { title: "", text: "", icon: "check" }])}><Plus /> Ajouter un élément</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "product": {
            const selected = (value as string) ?? "";
            return (
              <fieldset key={f.key} className={`${wide} space-y-2`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                <select aria-label={f.label} value={selected} onChange={(event) => set(f.key, event.target.value)} className={selectCls}>
                  <option value="">+ Choisir un produit…</option>
                  {opts.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "products": {
            const ids = (value as string[]) ?? [];
            const name = (id: string) => opts.products.find((p) => p.id === id)?.name ?? "Produit retiré du catalogue";
            return (
              <fieldset key={f.key} className={`${wide} space-y-2`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                <ol className="space-y-1 text-sm">
                  {ids.map((id, i) => (
                    <li key={id} className="flex items-center justify-between gap-2 rounded-lg border bg-white py-1 pr-1 pl-3">
                      <span className="min-w-0 truncate"><span className="text-muted-foreground tabular-nums">{i + 1}.</span> {name(id)}</span>
                      <RowActions index={i} count={ids.length} label={name(id)} onMove={(to) => set(f.key, moveItem(ids, i, to))} onRemove={() => set(f.key, ids.filter((x) => x !== id))} />
                    </li>
                  ))}
                </ol>
                {ids.length < (f.key === "floating_product_ids" ? 5 : 24) && (
                  <select aria-label="Ajouter un produit" value="" onChange={(e) => e.target.value && set(f.key, [...ids, e.target.value])} className={selectCls}>
                    <option value="">+ Ajouter un produit…</option>
                    {opts.products.filter((p) => !ids.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
                {f.key === "floating_product_ids" && <p className="text-muted-foreground text-xs">{ids.length}/5 produits sélectionnés. Les prix proviennent du tarif journalier du catalogue.</p>}
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }

          case "deliveryAreas": {
            const areas = (value as { city: string; department: string }[]) ?? [];
            const updateArea = (i: number, patch: object) => set(f.key, areas.map((area, j) => j === i ? { ...area, ...patch } : area));
            return (
              <fieldset key={f.key} className={wide ? wide + " space-y-2" : "space-y-2"}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {f.hint && <p className="text-muted-foreground text-xs">{f.hint}</p>}
                {areas.map((area, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input aria-label={"Ville desservie " + (i + 1)} placeholder="Ville" value={area.city} onChange={(e) => updateArea(i, { city: e.target.value })} />
                    <Input aria-label={"Département de " + (area.city || (i + 1))} placeholder="Département (ex. Yvelines - 78)" value={area.department} onChange={(e) => updateArea(i, { department: e.target.value })} />
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={"Supprimer la zone " + (i + 1)} onClick={() => set(f.key, areas.filter((_, j) => j !== i))}><Trash2 /></Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => set(f.key, [...areas, { city: "", department: "" }])}><Plus /> Ajouter une zone</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "hours": {
            const hours = (value as { days: string; time: string }[]) ?? [];
            const updateHour = (i: number, patch: object) => set(f.key, hours.map((h, j) => (j === i ? { ...h, ...patch } : h)));
            return (
              <fieldset key={f.key} className={wide ? wide + " space-y-2" : "space-y-2"}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {hours.map((h, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input aria-label={"Jours, ligne " + (i + 1)} placeholder="Jours (ex. Lundi – Vendredi)" value={h.days} onChange={(e) => updateHour(i, { days: e.target.value })} aria-invalid={!!errors(`${f.key}.${i}.days`)} />
                    <Input aria-label={"Horaires, ligne " + (i + 1)} placeholder="Horaires (ex. 9h00 – 18h00 ou Fermé)" value={h.time} onChange={(e) => updateHour(i, { time: e.target.value })} />
                    <RowActions index={i} count={hours.length} label={`la ligne ${i + 1}`} onMove={(to) => set(f.key, moveItem(hours, i, to))} onRemove={() => set(f.key, hours.filter((_, j) => j !== i))} />
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={hours.length >= 10} onClick={() => set(f.key, [...hours, { days: "", time: "" }])}><Plus /> Ajouter une ligne</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "packages": {
            const packages = (value as { name: string; description: string; product_ids: string[]; indicative_price: string }[]) ?? [];
            const updatePackage = (i: number, patch: object) => set(f.key, packages.map((item, j) => j === i ? { ...item, ...patch } : item));
            return (
              <fieldset key={f.key} className={wide ? wide + " space-y-4" : "space-y-4"}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {packages.map((item, i) => {
                  const productName = (id: string) => opts.products.find((p) => p.id === id)?.name ?? "Produit indisponible";
                  return (
                    <div key={i} className="space-y-3 rounded-lg border bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">Formule {i + 1}</span>
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={"Supprimer la formule " + (i + 1)} onClick={() => set(f.key, packages.filter((_, j) => j !== i))}><Trash2 /></Button>
                      </div>
                      <Input aria-label={"Nom de la formule " + (i + 1)} placeholder="Nom (ex. Formule Mariage)" value={item.name} onChange={(e) => updatePackage(i, { name: e.target.value })} />
                      <RichTextEditor value={item.description} onChange={(description) => updatePackage(i, { description })} onBlur={() => undefined} />
                      <Input aria-label={"Prix indicatif de la formule " + (i + 1)} placeholder="Prix indicatif (facultatif, ex. À partir de 250 €)" value={item.indicative_price} onChange={(e) => updatePackage(i, { indicative_price: e.target.value })} />
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Produits inclus</p>
                        {item.product_ids.length > 0 && <ul className="space-y-1 text-sm">{item.product_ids.map((id) => <li key={id} className="flex items-center justify-between gap-2 rounded border px-2 py-1">{productName(id)}<Button type="button" variant="ghost" size="icon-sm" aria-label={"Retirer " + productName(id)} onClick={() => updatePackage(i, { product_ids: item.product_ids.filter((x) => x !== id) })}><X /></Button></li>)}</ul>}
                        <select aria-label={"Ajouter un produit à la formule " + (i + 1)} value="" onChange={(e) => e.target.value && updatePackage(i, { product_ids: [...item.product_ids, e.target.value] })} className={selectCls}>
                          <option value="">+ Ajouter un produit du catalogue…</option>
                          {opts.products.filter((p) => !item.product_ids.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                    </div>
                  );
                })}
                <Button type="button" variant="outline" size="sm" onClick={() => set(f.key, [...packages, { name: "", description: "", product_ids: [], indicative_price: "" }])}><Plus /> Ajouter une formule</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "select":
          case "category":
          case "theme": {
            const options: [string, string][] =
              f.kind === "select" ? f.options! : f.kind === "category" ? opts.categories.map((c) => [c.slug, c.name]) : [["", "Tous les thèmes"], ...opts.themes.map((t): [string, string] => [t, t])];
            return (
              <Field key={f.key} label={f.label} hint={f.hint} error={err}>
                <select value={String(value ?? "")} onChange={(e) => set(f.key, e.target.value)} className={selectCls}>
                  {f.kind === "category" && <option value="">Choisir…</option>}
                  {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
            );
          }
          case "textarea":
          case "richtext":
            return <Field key={f.key} label={f.label} hint={f.hint} error={err} className={wide}>{f.kind === "richtext" ? <RichTextEditor value={String(value ?? "")} onChange={(v) => set(f.key, v)} onBlur={() => undefined} invalid={!!err} /> : <Textarea rows={3} value={String(value ?? "")} onChange={(e) => set(f.key, e.target.value)} />}</Field>;
          case "number":
            return <Field key={f.key} label={f.label} hint={f.hint} error={err}><Input type="number" min={f.key === "interval" ? 3 : f.key === "overlay_opacity" || f.key === "radius_km" ? 0 : 1} max={f.key === "interval" ? 12 : f.key === "overlay_opacity" ? 100 : f.key === "radius_km" ? 500 : 24} value={Number(value ?? (f.key === "overlay_opacity" ? 100 : f.key === "radius_km" ? 0 : 1))} onChange={(e) => set(f.key, Number(e.target.value))} /></Field>;
          default:
            return <Field key={f.key} label={f.label} hint={f.hint} error={err}><Input placeholder={f.kind === "href" ? "/catalogue" : undefined} value={String(value ?? "")} onChange={(e) => set(f.key, e.target.value)} /></Field>;
        }
      })}
    </div>
  );
}

type Props = {
  id: string;
  kind: "page" | "post";
  isHome: boolean;
  initial: PageContent;
  initialSlug: string;
  initialCategoryId: string | null;
  blogCategories: { id: string; name: string }[];
  opts: EditorOptions;
};

export function PageEditor({ id, kind, isHome, initial, initialSlug, initialCategoryId, blogCategories, opts }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [content, setContent] = useState<PageContent>(initial);
  const [slug, setSlug] = useState(initialSlug);
  const [categoryId, setCategoryId] = useState(initialCategoryId ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [pickerAt, setPickerAt] = useState<number | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [armedId, setArmedId] = useState<string>();

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const patch = (p: Partial<PageContent>) => {
    setContent((c) => ({ ...c, ...p }));
    setDirty(true);
  };
  const setBlocks = (blocks: Block[]) => patch({ blocks });
  const toggleOpen = (blockId: string, open: boolean) =>
    setOpenIds((s) => {
      if (s.has(blockId) === open) return s;
      const next = new Set(s);
      if (open) next.add(blockId);
      else next.delete(blockId);
      return next;
    });
  const insertAt = (at: number, block: Block) => {
    setBlocks([...content.blocks.slice(0, at), block, ...content.blocks.slice(at)]);
    toggleOpen(block.id, true);
  };
  const duplicate = (i: number) => insertAt(i + 1, { ...structuredClone(content.blocks[i]), id: crypto.randomUUID().slice(0, 8), anchor: "" });
  const updateBlock = (i: number, b: Block) => setBlocks(content.blocks.map((x, j) => (j === i ? b : x)));
  const endDrag = () => { setDragFrom(null); setDragOver(null); setArmedId(undefined); };
  const allOpen = content.blocks.length > 0 && content.blocks.every((b) => openIds.has(b.id));
  const hiddenCount = content.blocks.filter((b) => b.hidden).length;

  async function save() {
    const result = await savePageDraft(id, { meta: { slug, category_id: categoryId || null }, content });
    setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
    setDirty(false);
    return true;
  }

  const run = (publish: boolean, at?: string) =>
    start(async () => {
      if (!(await save())) return;
      if (!publish) {
        toast.success("Brouillon enregistré");
        router.refresh();
        return;
      }
      const result = await publishPage(id, at ? new Date(at).toISOString() : null);
      if (result.ok) {
        toast.success(result.message);
        setScheduleAt("");
      } else toast.error(result.error);
      router.refresh();
    });

  const blockErrors = (i: number) => (key: string) => errors[`blocks.${i}.${key}`];
  const blockHasError = (i: number) => Object.keys(errors).some((k) => k.startsWith(`blocks.${i}.`));

  return (
    <div className="space-y-6">
      <div className="bg-background/95 sticky top-16 z-20 -mx-1 flex flex-wrap items-center gap-2 border-b px-1 py-3 backdrop-blur">
        <Button type="button" variant="outline" disabled={pending} onClick={() => run(false)}>{pending ? "Enregistrement…" : "Enregistrer le brouillon"}</Button>
        <Button asChild type="button" variant="ghost">
          <Link href={`/apercu/${id}`} target="_blank" onClick={(e) => { if (dirty) { e.preventDefault(); toast.info("Enregistrez le brouillon avant de l'afficher en aperçu."); } }}><Eye /> Aperçu</Link>
        </Button>
        <Button type="button" disabled={pending} onClick={() => run(true)}><Send /> Publier maintenant</Button>
        <div className="flex items-center gap-2">
          <label htmlFor="schedule-at" className="text-muted-foreground text-sm">ou le</label>
          <Input id="schedule-at" type="datetime-local" className="w-52" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
          <Button type="button" variant="outline" disabled={pending || !scheduleAt} onClick={() => run(true, scheduleAt)}>Programmer</Button>
        </div>
        {dirty && <span className="text-brass-deep ml-auto text-sm" role="status">Modifications non enregistrées</span>}
      </div>

      <section className="grid gap-4 rounded-lg border bg-white p-5 md:grid-cols-2">
        <h2 className="font-sans text-base font-semibold md:col-span-2">Informations et référencement</h2>
        <Field label="Titre" error={errors.title}><Input value={content.title} maxLength={160} onChange={(e) => patch({ title: e.target.value })} /></Field>
        <Field label="Adresse de la page" hint={isHome ? "La page d'accueil reste à l'adresse /." : kind === "post" ? `/blog/${slug}` : `/${slug}`} error={errors.slug}>
          <Input value={isHome ? "/" : slug} disabled={isHome} onChange={(e) => { setSlug(e.target.value); setDirty(true); }} />
        </Field>
        <Field label="Description (moteurs de recherche et partage)" optional className="md:col-span-2" hint="150 à 160 caractères conseillés." error={errors.description}>
          <Textarea rows={2} maxLength={300} value={content.description} onChange={(e) => patch({ description: e.target.value })} />
        </Field>
        <Field label="Titre SEO" optional hint="Titre affiché dans Google, 30 à 60 caractères. Vide = le titre ci-dessus." error={errors.seo_title}>
          <Input value={content.seo_title ?? ""} maxLength={70} onChange={(e) => patch({ seo_title: e.target.value })} />
        </Field>
        <Field label="Mot-clé principal" optional hint="La recherche que cette page doit cibler, ex. « organiser un mariage en extérieur »." error={errors.focus_keyword}>
          <Input value={content.focus_keyword ?? ""} maxLength={100} onChange={(e) => patch({ focus_keyword: e.target.value })} />
        </Field>
        {kind === "post" && (
          <>
            <Field label="Chapô (résumé affiché en tête et dans la liste)" optional className="md:col-span-2" error={errors.excerpt}>
              <Textarea rows={3} maxLength={500} value={content.excerpt} onChange={(e) => patch({ excerpt: e.target.value })} />
            </Field>
            <Field label="Catégorie du blog" optional>
              <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setDirty(true); }} className={selectCls}>
                <option value="">Aucune</option>
                {blogCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </>
        )}
        <div className="md:col-span-2">
          <ImageField label={kind === "post" ? "Image de couverture et de partage" : "Image de partage (réseaux sociaux)"} value={content.image} nullable onChange={(image) => patch({ image })} media={opts.media} error={errors["image.alt"] ?? errors["image.url"]} />
        </div>
      </section>

      <section aria-labelledby="blocks-title" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="blocks-title" className="font-sans text-base font-semibold">Blocs de la page</h2>
            <p className="text-muted-foreground text-sm">
              {content.blocks.length} bloc{content.blocks.length > 1 ? "s" : ""}{hiddenCount > 0 && ` · ${hiddenCount} masqué${hiddenCount > 1 ? "s" : ""}`} · glissez la poignée pour réordonner
            </p>
          </div>
          <div className="flex gap-2">
            {content.blocks.length > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setOpenIds(allOpen ? new Set() : new Set(content.blocks.map((b) => b.id)))}>
                {allOpen ? <><ChevronsDownUp /> Tout replier</> : <><ChevronsUpDown /> Tout déplier</>}
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => setAiOpen(true)}><Sparkles className="text-brass-deep" /> Générer avec l&apos;IA</Button>
            <Button type="button" size="sm" onClick={() => setPickerAt(content.blocks.length)}><Plus /> Ajouter un bloc</Button>
          </div>
        </div>

        {content.blocks.length === 0 && (
          <button type="button" onClick={() => setPickerAt(0)} className="text-muted-foreground hover:border-brass/60 hover:text-foreground flex w-full flex-col items-center gap-2 rounded-xl border border-dashed bg-white p-10 text-sm transition-colors">
            <span className="bg-linen text-brass-deep grid size-10 place-items-center rounded-full"><Plus className="size-5" aria-hidden /></span>
            Aucun bloc pour l&apos;instant : ajoutez la première section de la page.
          </button>
        )}

        <ol className="space-y-0">
          {content.blocks.map((block, i) => {
            const meta = BLOCK_META[block.type];
            const Icon = meta.icon;
            const hasError = blockHasError(i);
            const title = "title" in block && block.title ? block.title.replace(/\*/g, "") : "";
            return (
              <li key={block.id}>
                {i > 0 && <InsertSlot onClick={() => setPickerAt(i)} />}
                <details
                  open={hasError || openIds.has(block.id)}
                  onToggle={(e) => toggleOpen(block.id, e.currentTarget.open)}
                  draggable={armedId === block.id}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDragFrom(i); }}
                  onDragOver={(e) => { if (dragFrom === null) return; e.preventDefault(); setDragOver(i); }}
                  onDrop={(e) => { e.preventDefault(); if (dragFrom !== null) setBlocks(moveItem(content.blocks, dragFrom, i)); endDrag(); }}
                  onDragEnd={endDrag}
                  className={cn(
                    "group/block rounded-xl border bg-white transition-[box-shadow,border-color,opacity] duration-150 ease-out open:shadow-[0_8px_24px_rgba(27,24,18,0.06)]",
                    hasError && "border-destructive/50 ring-destructive/20 ring-2",
                    block.hidden && "border-dashed",
                    dragFrom === i && "opacity-50",
                    dragOver === i && dragFrom !== i && "border-brass ring-brass/30 ring-2",
                  )}
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-xl sm:flex-nowrap px-3 py-2.5 select-none [&::-webkit-details-marker]:hidden">
                    <span
                      className="text-muted-foreground hover:text-foreground -ml-1 hidden cursor-grab touch-none rounded p-1 active:cursor-grabbing sm:block"
                      onPointerDown={() => {
                        setArmedId(block.id);
                        // Disarm wherever the pointer is released, or the block stays draggable and breaks text selection in its fields.
                        window.addEventListener("pointerup", () => setArmedId(undefined), { once: true });
                      }}
                      onClick={(e) => e.preventDefault()}
                      aria-hidden
                      title="Glisser pour déplacer"
                    >
                      <GripVertical className="size-4" />
                    </span>
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", block.hidden ? "bg-muted text-muted-foreground" : "bg-ink text-brass")}><Icon className="size-4" aria-hidden /></span>
                    <span className={cn("min-w-0 flex-1", block.hidden && "opacity-60")}>
                      <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                        <span className="tabular-nums">{String(i + 1).padStart(2, "0")}</span>· {BLOCK_LABELS[block.type]}
                      </span>
                      <span className="block truncate text-sm font-medium">{title || <span className="text-muted-foreground italic">Sans titre</span>}</span>
                    </span>
                    {block.hidden && <span className="bg-muted text-muted-foreground hidden rounded-full px-2 py-0.5 text-xs font-medium sm:inline">Masqué</span>}
                    {hasError && <span className="bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-xs font-medium">À corriger</span>}
                    <span className="order-last flex w-full items-center justify-end gap-0.5 sm:order-none sm:w-auto" onClick={(e) => e.preventDefault()}>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={block.hidden ? `Afficher le bloc ${i + 1} sur le site` : `Masquer le bloc ${i + 1} sur le site`} title={block.hidden ? "Afficher sur le site" : "Masquer sur le site"} onClick={() => updateBlock(i, { ...block, hidden: !block.hidden })}>{block.hidden ? <EyeOff /> : <Eye />}</Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Dupliquer le bloc ${i + 1}`} title="Dupliquer" onClick={() => duplicate(i)}><Copy /></Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Monter le bloc ${i + 1}`} title="Monter" disabled={i === 0} onClick={() => setBlocks(moveItem(content.blocks, i, i - 1))}><ArrowUp /></Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Descendre le bloc ${i + 1}`} title="Descendre" disabled={i === content.blocks.length - 1} onClick={() => setBlocks(moveItem(content.blocks, i, i + 1))}><ArrowDown /></Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Supprimer le bloc ${i + 1}`} title="Supprimer" onClick={() => { if (confirm("Supprimer ce bloc ?")) setBlocks(content.blocks.filter((_, j) => j !== i)); }}><Trash2 className="text-destructive" /></Button>
                    </span>
                    <ChevronDown className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-out group-open/block:rotate-180 motion-reduce:transition-none" aria-hidden />
                  </summary>
                  <div className="bg-muted/20 rounded-b-xl border-t p-4 sm:p-5">
                    <p className="text-muted-foreground mb-4 text-xs">{meta.hint}{block.hidden && " Ce bloc est masqué : il n'apparaît pas sur le site."}</p>
                    <BlockFields block={block as unknown as Loose} onChange={(b) => updateBlock(i, b as unknown as Block)} errors={blockErrors(i)} opts={opts} />
                  </div>
                </details>
              </li>
            );
          })}
        </ol>

        {content.blocks.length > 0 && (
          <button type="button" onClick={() => setPickerAt(content.blocks.length)} className="text-muted-foreground hover:border-brass/60 hover:text-foreground hover:bg-linen/40 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed bg-white p-4 text-sm font-medium transition-colors">
            <Plus className="size-4" aria-hidden /> Ajouter un bloc à la fin
          </button>
        )}

        <BlockPicker
          open={pickerAt !== null}
          onOpenChange={(o) => { if (!o) setPickerAt(null); }}
          onPick={(type) => { insertAt(pickerAt ?? content.blocks.length, emptyBlock(type)); setPickerAt(null); }}
        />
        <AiBlockDialog
          open={aiOpen}
          onOpenChange={setAiOpen}
          pageTitle={content.title}
          onInsert={(blocks) => {
            setBlocks([...content.blocks, ...blocks]);
            setOpenIds((s) => new Set([...s, ...blocks.map((b) => b.id)]));
            toast.success(`${blocks.length} bloc${blocks.length > 1 ? "s" : ""} ajouté${blocks.length > 1 ? "s" : ""} au brouillon.`);
          }}
        />
      </section>
    </div>
  );
}
