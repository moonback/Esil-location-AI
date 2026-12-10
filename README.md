

<p align="center">
  <img src="public/logo.png" alt="ESIL-LOCATION" width="220" />
</p>

<p align="center">
  <strong>La plateforme de gestion de location de matériel événementiel</strong><br />
  Catalogue public · demandes de devis · espace client · administration · CMS · SEO intelligent · suivi des locations et des stocks
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" />
  <img alt="React" src="https://img.shields.io/badge/React-19-149eca?logo=react" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-PostgreSQL%20%7C%20Auth%20%7C%20Storage-3ecf8e?logo=supabase" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind%20CSS-4-06b6d4?logo=tailwindcss" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-Vitest-6e9f18?logo=vitest" />
</p>

<p align="center">
  <a href="#-présentation">Présentation</a> ·
  <a href="#-fonctionnalités">Fonctionnalités</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-installation">Installation</a> ·
  <a href="#-déploiement">Déploiement</a>
</p>

---

## Sommaire

- [Présentation](#-présentation)
- [Périmètre fonctionnel](#-périmètre-fonctionnel)
- [Fonctionnalités](#-fonctionnalités)
- [SEO intelligent](#-seo-intelligent)
- [assistant, assistant vocal](#-assistant-technicien-vocal)
- [Parcours métier](#-parcours-métier)
- [Architecture technique](#-architecture-technique)
- [Structure du dépôt](#-structure-du-dépôt)
- [Modèle de données](#-modèle-de-données)
- [Règles métier et stock](#-règles-métier-et-stock)
- [Sécurité](#-sécurité)
- [Installation](#-installation)
- [Configuration](#-configuration)
- [Commandes disponibles](#-commandes-disponibles)
- [Captures d'écran](#-captures-décran)
- [Tests et qualité](#-tests-et-qualité)
- [Import WooCommerce](#-import-woocommerce)
- [Déploiement en production](#-déploiement-en-production)
- [Maintenance et exploitation](#-maintenance-et-exploitation)
- [Limites et évolutions](#-limites-et-évolutions)
- [Licence](#-licence)

> 📋 Le cahier des charges complet (besoins, exigences fonctionnelles et non fonctionnelles, critères de recette) est disponible dans [`docs/CAHIER_DES_CHARGES.md`](docs/CAHIER_DES_CHARGES.md).

## 🎯 Présentation

**ESIL-LOCATION** est une application web de location de matériel événementiel. Elle centralise la présentation du catalogue, la préparation des demandes de location, la création et la réponse aux devis, ainsi que le suivi opérationnel des locations et des stocks.

L'application est conçue autour d'un processus commercial sur devis. Le visiteur sélectionne des produits et une période, transmet une demande détaillée, puis l'équipe administrative prépare une proposition commerciale. Le client peut consulter cette proposition et l'accepter ou la refuser en ligne.

> **Important :** l'application ne réalise pas de paiement en ligne et une demande de devis ne constitue pas une réservation ferme. La location est créée et confirmée par l'équipe après acceptation du devis.

### Objectifs

- Présenter une offre de location avec un catalogue navigable et filtrable.
- Permettre de composer une demande selon les dates, les quantités et les besoins événementiels.
- Donner aux clients un espace personnel pour retrouver leurs demandes et leurs devis.
- Outiller l'équipe avec une administration centralisée.
- Sécuriser les règles importantes au niveau PostgreSQL, et pas uniquement dans l'interface.
- Permettre de personnaliser le site et ses contenus sans modifier le code.

## 🧭 Périmètre fonctionnel

| Espace | Utilisateurs | Responsabilités |
| --- | --- | --- |
| Site public | Visiteurs | Découverte, catalogue, fiches produits, recherche, comparaison, contact, contenus éditoriaux |
| Panier et demande | Visiteurs et clients | Sélection des articles, période, coordonnées et envoi d'une demande de devis |
| Espace client | Clients connectés | Tableau de bord, demandes, détails, devis, profil |
| Réponse au devis | Destinataire du devis | Consultation par lien sécurisé, acceptation ou refus selon la validité |
| Administration | Administrateurs | Catalogue, demandes, devis, locations, clients, stock, CMS, messages, paramètres |
| Base de données | Application | Intégrité, calculs, autorisations, disponibilité, historique et stockage |

### Ce que l'application ne fait pas

- Aucun paiement ou encaissement en ligne.
- Aucune réservation ferme déclenchée par le simple ajout au panier ou l'envoi d'une demande.
- Aucun blocage de stock au stade de la demande de devis.
- Aucune confirmation automatique d'une location par le client : l'équipe doit effectuer la confirmation opérationnelle dans l'administration.

## ✨ Fonctionnalités

### Site public

- **Accueil piloté par le CMS** : la page d'accueil est rendue à partir de blocs éditoriaux publiés. Un contenu de secours est prévu si la page d'accueil n'est pas publiée.
- **Catalogue** : affichage paginé des produits actifs, avec 12 résultats par page.
- **Catégories hiérarchiques** : catégories et sous-catégories, navigation dans l'arborescence et pages de catégorie.
- **Recherche et filtres** : recherche par nom, catégorie, prix journalier minimum et maximum, tri par pertinence ou prix, filtres dynamiques sur les caractéristiques configurées.
- **Fiches produits** : présentation, caractéristiques, galerie d'images, tarif journalier et produits similaires. Un calendrier mensuel permet de choisir les dates de début et de fin de location, avec plage visuelle, navigation entre les mois et dates passées désactivées. La disponibilité est vérifiée sur la période sélectionnée.
- **Estimation et packs** : détail du prix catalogue, économie liée au tarif dégressif et total estimé selon la période et la quantité. Un composeur permet de réunir le produit consulté et des produits complémentaires similaires, de contrôler leur disponibilité sur la même période et de les ajouter au panier ou de demander un tarif pack. Les articles sur devis restent signalés comme tels ; aucune remise de pack n'est inventée.
- **Panier** : sélection de produits et quantités, période de location, choix **Livraison** ou **Retrait au dépôt** (Mantes-la-Ville), récapitulatif avec prix plein, remise de [tarif dégressif](#tarif-dégressif) et total estimé, conservation côté navigateur et vérification des prix et disponibilités auprès du serveur.
- **Comparateur** : comparaison de produits sélectionnés.
- **Demande de devis** en quatre étapes (panier et dates, coordonnées, événement, récapitulatif) : type et adresse complète de l'événement (rue, code postal, ville), livraison ou retrait au dépôt (choix repris du panier), adresse de livraison si elle diffère, heures de livraison et de reprise souhaitées, informations d'accès au site (étage, ascenseur ou monte-charge, accès facile, porte large, escaliers ; demandées seulement en cas de livraison) et commentaire. Le récapitulatif affiche le détail de l'estimation et la remise dégressive.
- **Recherche instantanée** : point d'entrée de recherche dédié.
- **Contact** : formulaire de message.
- **Pages éditoriales** : pages CMS, blog, FAQ, témoignages, mentions légales et conditions générales.
- **Navigation administrable** : menus principal et pied de page.
- **Contact flottant** : configuration des moyens et plages de contact depuis les paramètres.
- **Assistant en ligne** : chat écrit avec l'assistant sur la page plein écran `/assistant` et dans un chat flottant ouvert depuis chaque fiche produit (bouton « Poser une question à … »), qui pose des questions de clarification avant de conseiller. La page `/assistant` ajoute l'arrêt et la régénération des réponses, les relances, l'ajout au panier depuis les cartes produit, un récapitulatif de l'événement et la dictée vocale (voir [Assistant écrit des visiteurs](#assistant-écrit-des-visiteurs)).
- **SEO technique** : métadonnées, URL canoniques, Open Graph, sitemap et robots ; données structurées `LocalBusiness`, `WebSite` (recherche interne), `Product` (prix à la journée, catégorie, mots-clés) et `BreadcrumbList` ; pages de recherche, tri et filtres en `noindex, follow` ; titre et URL canonique propres à chaque page de pagination.

### Authentification et espace client

- Inscription et connexion par email et mot de passe.
- Confirmation d'adresse email.
- Mot de passe oublié et réinitialisation.
- Protection des routes de compte.
- Tableau de bord avec synthèse des demandes, devis à traiter et locations confirmées.
- Historique et détail des demandes.
- Consultation des devis envoyés.
- Gestion des informations du profil.
- Rattachement des demandes invitées au compte créé ensuite lorsque l'adresse email est confirmée et correspond à celle de la demande.

### Devis et processus commercial

- Création d'une demande par un visiteur ou un client.
- Numérotation métier des demandes, devis et locations.
- Traitement administratif d'une demande.
- Création et édition d'un devis en brouillon.
- Retour en brouillon d'un devis envoyé, accepté ou annulé pour le corriger et le renvoyer, tant qu'aucune location active n'en découle (une location annulée liée est supprimée et la demande repasse « en cours d'étude »).
- Lignes de devis personnalisables, quantités, tarifs unitaires et nombre de jours ; l'éditeur affiche les jours facturés quand le tarif dégressif s'applique.
- Devis prérempli depuis une demande : lignes, période et frais de livraison (à zéro si le client a choisi le retrait au dépôt).
- Frais de livraison, frais complémentaires, remise, conditions et notes.
- Calcul des sous-totaux et du total.
- Envoi du devis au client et génération d'un lien public doté d'un jeton secret.
- Acceptation ou refus en ligne, sous réserve que le devis soit envoyé et encore valide.
- Génération et consultation du devis PDF ; la colonne des jours indique les jours facturés, par exemple `7 (3,5)`.
- Notifications email et journalisation de leur état.

### Administration

L'interface d'administration est protégée par le rôle `admin`. Elle comprend notamment :

| Module | Fonctions |
| --- | --- |
| Tableau de bord | Indicateurs et éléments nécessitant une action |
| Produits | Création, modification, activation, désactivation, suppression, gestion des photos ([recherche de photos sur internet](#recherche-de-photos-sur-internet)), tarif dégressif activable par produit, titre/description SEO, mot-clé principal et mots-clés de longue traîne, [modification en masse](#modification-en-masse-du-catalogue) |
| Catégories | Hiérarchie, ordre, visibilité, descriptions et images, [modification en masse](#modification-en-masse-du-catalogue) |
| Demandes | Consultation (mode livraison ou retrait, heures souhaitées, accès au site, jours facturés), suivi des statuts et notes internes |
| Devis | Création, édition, envoi, retour en brouillon, suivi des réponses et PDF |
| Locations | Confirmation opérationnelle, préparation, livraison, retour et clôture |
| « Tout vider » | Sur Demandes, Devis et Locations : suppression de toutes les demandes, devis et locations en une transaction, après saisie du mot `SUPPRIMER` (revérifié côté serveur par la RPC `admin_purge_sales`) |
| Clients | Consultation des comptes et informations client |
| Stocks | Quantités, mouvements et disponibilité |
| Messages | Lecture, marquage comme lu et suppression |
| Pages et blog | Édition de contenus, brouillons et publication, génération de blocs par IA (OpenRouter) |
| FAQ et témoignages | Gestion des contenus affichés sur le site |
| Médias | Bibliothèque d'images et de vidéos MP4 (fonds de bandeau, 50 Mo max) |
| Navigation | Édition des menus et éléments mis en avant |
| Paramètres | Identité, coordonnées, informations légales, devis, livraison, grille des coefficients de durée (tarif dégressif), modèle IA de l'éditeur de pages, notifications et annonce |
| Apparence | Logo, palette, typographies et paramètres visuels du thème |
| Thèmes saisonniers (`/admin/themes`) | Nouvel An, Noël, Saint-Valentin et Halloween : activation, dates et message du bandeau (voir [Thèmes saisonniers](#thèmes-saisonniers)) |
| SEO intelligent | Audits des fiches produits, catégories et pages CMS en arrière-plan, scores, constats, propositions à valider, aperçu Google, budget IA, données Google Search Console, réinitialisation (voir [SEO intelligent](#-seo-intelligent)) |
| Assistant vocal (`/admin/assistant`) | Nom de l'assistant, réglages du assistant vocal Gemini Live, test de connexion, budget et historique des sessions (voir [assistant](#-assistant-technicien-vocal)) |

Les fonctionnalités exactes proposées dans chaque écran sont celles implémentées dans les pages et Server Actions correspondantes.

#### Modification en masse du catalogue

Dans `/admin/produits` et `/admin/categories`, des cases à cocher permettent de sélectionner plusieurs lignes (« tout sélectionner » porte sur la page affichée). Une barre d'actions apparaît alors en bas de l'écran, y compris sur mobile.

| Liste | Actions groupées |
| --- | --- |
| Produits | Changer la catégorie ; activer ou désactiver ; mettre en avant ou retirer de la mise en avant ; ajuster le prix journalier (variation en %, variation en € ou nouveau prix fixe, arrondi au centime et jamais négatif) ; supprimer après confirmation |
| Catégories | Changer la catégorie parente ; afficher ou masquer ; supprimer après confirmation, en choisissant vers quelle catégorie déplacer les produits rattachés |

Règles appliquées côté serveur :

- Les Server Actions (`bulkUpdateProducts`, `bulkDeleteProducts`, `bulkUpdateCategories`, `bulkDeleteCategories` dans `src/app/actions/admin-catalog.ts`) vérifient le rôle `admin` et valident les entrées : identifiants UUID, 200 éléments au maximum par action. Schémas et calculs : `src/lib/products/bulk.ts`.
- Un produit déjà loué n'est pas supprimé : il est désactivé, pour conserver l'historique des locations (même règle que « Tout supprimer »).
- La suppression de catégories est refusée si des produits y sont rattachés et qu'aucune catégorie de destination n'est choisie. Une catégorie dont des sous-catégories ne sont pas sélectionnées est conservée.
- Un déplacement de catégorie est refusé s'il dépasse trois niveaux ou place une catégorie sous l'une de ses propres sous-catégories.
- Les produits n'ont pas de statut « brouillon » : la visibilité repose sur `is_active` (actif/inactif) et la mise en avant sur `is_featured`.

#### Recherche de photos sur internet

Dans le bloc **Images** de chaque fiche produit admin (`/admin/produits/[id]`, et la fenêtre « Modifier le produit » de la page publique), le bouton **« Rechercher sur internet »** ouvre une recherche Google Images (via [Serper.dev](https://serper.dev), résultats France) pré-remplie avec le nom du produit. On clique sur les photos voulues (10 au maximum), puis sur « Ajouter à la fiche ».

- Les photos sont téléchargées côté serveur puis enregistrées dans le bucket `catalog` : elles ne dépendent plus du site d'origine.
- Elles passent par les mêmes contrôles que l'envoi classique (signature binaire JPEG/PNG/WebP/AVIF, 5 Mo max) ; seules les adresses `https` publiques sont acceptées, y compris après redirection (`isPublicHttpsUrl` dans `src/lib/uploads.ts`).
- Server Actions : `searchProductImages` et `importProductImagesFromUrls` dans `src/app/actions/admin-catalog.ts`, réservées au rôle `admin`.
- Nécessite `SERPER_API_KEY` (voir [Configuration](#-configuration)). Certains sites bloquent la copie : l'image est alors signalée et les autres sont ajoutées.
- Vérifiez que vous avez le droit d'utiliser les photos trouvées.

### CMS et personnalisation

Le CMS permet de gérer les pages et articles sous forme de blocs structurés. Les contenus publiés sont exposés via une vue dédiée aux versions publiées : le site public ne lit pas directement les brouillons.

Le CMS comprend également :

- Gestion des pages et des articles.
- Brouillons et publication.
- Historique de publication.
- Catégories de blog.
- Blocs de contenu (dont les blocs de présentation, de texte et de sélection de produits).
- FAQ et témoignages.
- Bibliothèque de médias.
- Menus principal et footer.
- Sélection de produits mis en avant.
- Métadonnées SEO et image de partage.
- Paramètres d'apparence centralisés.

Le thème est configurable avec des couleurs, un rayon d'interface et des paires de polices prédéfinies. Les contrastes sont contrôlés par le schéma de validation avant application.

### Icône du site

L'icône (onglet du navigateur, favoris, écran d'accueil iOS) est le logo rond « ESIL LOCATION », argent et or sur fond sombre :

| Fichier | Usage |
| --- | --- |
| `public/icon.svg` | Source vectorielle, servie aux navigateurs récents |
| `public/favicon.ico` | 16, 32 et 48 px pour les anciens navigateurs |
| `public/apple-touch-icon.png` | 180 px pour l'écran d'accueil iOS |

Les fichiers sont déclarés dans `generateMetadata` (`src/app/layout.tsx`). Si la colonne `company_settings.favicon_url` est renseignée, cette URL remplace l'icône par défaut (aucun écran d'administration ne la modifie encore). Pour changer l'icône, modifier `public/icon.svg` puis régénérer les PNG et l'ICO à partir de ce fichier.

### Thèmes saisonniers

Depuis `/admin/themes` (menu **Configuration › Thèmes saisonniers**), chaque thème s'active ou se désactive, avec ses dates de début et de fin (incluses) et le message de son bandeau. Le thème s'applique au site public et aux pages de connexion et d'inscription ; l'administration n'est pas décorée.

| Thème | Dates par défaut | Visuel |
| --- | --- | --- |
| Nouvel An | 26 déc. → 15 janv. | Bandeau noir et or « Bonne année », confettis multicolores en 3D |
| Noël | 10 déc. → 5 janv. | Logo de Noël (`public/logo-noel.png`), bandeau bordeaux et vert, neige |
| Saint-Valentin | 7 → 15 févr. | Bandeau rose, cœurs qui s'envolent |
| Halloween | 24 oct. → 1er nov. | Bandeau violet et orange, citrouilles, chauves-souris et fantômes |

Règles :

- **Priorité** : si plusieurs thèmes sont actifs le même jour, le premier du tableau ci-dessus l'emporte (le Nouvel An passe devant Noël). La page admin indique le thème affiché aujourd'hui (heure de Paris).
- **Message** : laissé vide, le message par défaut du thème s'affiche. `{année}` est remplacé par l'année à venir en décembre, par l'année en cours sinon. 160 caractères au maximum, affichés comme du texte (jamais comme du HTML).
- **Annonce** : une annonce active (Paramètres) remplace le bandeau saisonnier ; les animations restent.
- **Dates par défaut** : tant qu'un thème n'a jamais été enregistré, ses dates suivent la saison en cours ou la prochaine. Une fois enregistrées, elles sont fixes : il faut les reporter d'une année sur l'autre.
- **Accessibilité** : décors en CSS uniquement, ignorés par les lecteurs d'écran et sans effet sur les clics ; ils disparaissent si l'utilisateur a demandé à réduire les animations.

Stockage : chaque thème est une clé de la colonne JSON `company_settings.theme` (`newyear`, `festive`, `valentin`, `halloween`, au format `{ enabled, starts_on, ends_on, message }`), sans migration. Logique et validation : `src/lib/theme.ts` (`SEASONS`, `readSeason`, `activeSeason`) ; rendu : `src/components/site/seasonal.tsx` ; Server Action : `saveSeasonTheme` dans `src/app/actions/admin-ops.ts` ; tests : `tests/unit/festive-theme.test.ts`.

## 🔎 SEO intelligent

Module d'administration (`/admin/seo`) qui audite les fiches produits actives, les pages de catégories et les pages et articles du CMS, mesure leur qualité SEO et prépare des propositions (les propositions de réécriture restent limitées aux fiches produits). **Rien n'est publié sans validation explicite d'un administrateur.**

Les catégories disposent de leurs propres champs SEO (titre, description, mot-clé principal). Laissés vides, le titre et la description automatiques sont conservés.

### Fonctionnement

```mermaid
flowchart LR
    A[Bouton « Lancer un audit »] --> B[seo_runs : queued]
    C[Tâche Netlify quotidienne 8 h Paris] --> D["/api/cron/seo"]
    B --> E[Exécution en arrière-plan]
    D --> E
    E --> F[Audit déterministe par fiche]
    F --> G{IA disponible ?}
    G -->|Oui, budget ou modèle gratuit| H[OpenRouter]
    G -->|Non| I[Suggestions déterministes]
    H --> J[seo_page_audits + seo_proposals]
    I --> J
    J --> K[Validation ou rejet par l'administrateur]
    K --> L[Mise à jour de la fiche produit]
```

- **Lancement** : manuel depuis l'administration (exécuté après la réponse avec `after()`, progression suivie uniquement pendant l'audit) ou quotidien via les fonctions Netlify planifiées, protégées par `CRON_SECRET`.
- **Volume** : jusqu'à `max_products_per_run` fiches par audit (25 par défaut), les moins récemment modifiées d'abord.
- **Réinitialisation** : un bouton avec confirmation efface l'historique, les scores, les constats et les propositions. Les métadonnées déjà appliquées et le suivi du budget IA sont conservés.

### Contrôles réalisés

| Domaine | Contrôles |
| --- | --- |
| Mots-clés | Mot-clé principal absent, absence de longue traîne (4 mots ou plus), cannibalisation (même mot-clé principal sur deux fiches) |
| Titre | Absent, trop long (> 60 car.), trop court (< 30 car.), sans le mot-clé principal, en double sur le catalogue |
| Meta description | Absente, trop longue (> 160 car.), trop courte (< 70 car.), sans le mot-clé principal |
| Contenu | Fiche sans description ni caractéristiques, description de moins de 80 mots, mot-clé absent du texte |
| Images | Fiche sans image, images sans texte alternatif |

Chaque constat pèse sur un score sur 100 (avertissement − 15, conseil − 5). La correspondance des mots-clés tolère accents, pluriels et ordre des mots.

### Recherche de mots-clés

Les mots-clés sont construits **uniquement à partir des faits du catalogue** :

- requête principale à intention transactionnelle (`location <matériel>`) et variante `louer <matériel>` ;
- terme de catégorie ;
- longue traîne avec les types d'événements réellement cités sur la fiche (mariage, séminaire, anniversaire, baptême, réception, etc.) ;
- SEO local avec la ville renseignée dans `/admin/parametres`.

L'IA reçoit ces pistes, les problèmes à corriger et la ville. Tout mot-clé proposé par l'IA contenant un terme absent de la fiche est rejeté automatiquement, ce qui empêche l'invention de villes, d'usages ou de marques.

### IA et budget

- Fournisseur : [OpenRouter](https://openrouter.ai), modèle choisi dans **Fournisseur IA** (en-tête de la page SEO).
- Sans `OPENROUTER_API_KEY`, l'audit fonctionne en mode déterministe.
- **Modèle payant** : budget mensuel en euros (`monthly_ai_budget_eur`), réservation du coût maximal avant chaque appel, 3 appels IA au plus par audit, blocage par précaution si le coût réel n'est pas communiqué.
- **Modèle gratuit** (tous les prix du catalogue OpenRouter à zéro) : aucun coût décompté, budget ni consommé ni bloquant ; en cas de limite de débit, l'IA est coupée pour l'audit en cours et les suggestions déterministes sont conservées.

### Validation des propositions

Chaque fiche affiche un aperçu Google après validation, la valeur actuelle, la suggestion, la longueur (avec verdict écrit), la confiance, le mot-clé ciblé et la justification. Une proposition est invalidée automatiquement si les faits du catalogue ont changé depuis l'audit (empreinte SHA-256 du nom, slug, descriptions, caractéristiques et catégorie) ou si la fiche a été modifiée entre-temps.

### Google Search Console

Facultatif. Lorsque `GSC_SERVICE_ACCOUNT_EMAIL`, `GSC_SERVICE_ACCOUNT_PRIVATE_KEY` et `GSC_SITE_URL` sont renseignés, les performances réelles (clics, impressions, CTR et position par date, page, requête et appareil) sont importées dans `seo_search_console_daily` :

- Accès en **lecture seule** via un compte de service Google Cloud (portée `webmasters.readonly`), ajouté comme utilisateur de la propriété Search Console. Aucun jeton OAuth n'est stocké.
- Synchronisation quotidienne par la tâche `/api/cron/seo`, ou manuelle depuis `/admin/seo`.
- Les données sont celles renvoyées par l'API, jamais estimées. Seuls les administrateurs peuvent les lire.

## 🎧 assistant, assistant vocal

Assistant vocal **réservé aux administrateurs** : un bouton dans l'en-tête (back-office et, si activé, site public) ouvre une conversation vocale bidirectionnelle en temps réel avec Gemini Live (`gemini-4-live` par défaut). Eric est le nom par défaut : il se change dans **Réglages › Personnalité › Nom de l'assistant** ; le bouton, la fenêtre d'appel, le menu d'administration et la présentation vocale (les « Eric » des prompts sont remplacés au moment de l'appel) reprennent ce nom. Eric aide à utiliser l'administration, à consulter les données métier et à préparer certaines opérations. Il peut être interrompu à tout moment.

```mermaid
sequenceDiagram
    participant A as Navigateur (admin)
    participant S as Next.js
    participant G as Gemini Live
    participant DB as Supabase
    A->>S: POST /api/eric/token
    S->>S: Rôle admin, activation, quotas, budget
    S->>G: Jeton éphémère à usage unique (configuration verrouillée)
    S-->>A: Jeton + identifiant de session
    A->>G: WebSocket audio (micro 16 kHz)
    G-->>A: Voix + transcription + appels d'outils
    A->>S: Consultation ou proposition d'action
    S->>DB: Lecture ou création d'une proposition en attente
    A->>S: Confirmation / refus explicite dans l'administration
    S->>DB: Exécution contrôlée et journalisée
```

### Outils disponibles

Les outils sont organisés par catégories et leur accès peut être configuré dans `/admin/assistant`.

- **Catalogue** : `chercher_produit`, `lister_produits` (catalogue complet, paginé), `fiche_produit`, `disponibilite`.
- **Navigation du site** : `lister_categories` pour présenter les catégories actives et `naviguer_site` pour ouvrir une page, une catégorie ou une fiche produit active. `fiche_produit` fournit également la destination de navigation.
- **Navigation du back-office** : `naviguer_backoffice` ouvre n'importe quelle section de l'administration, ou directement une fiche à partir de sa référence (`DEM-…`, `DEV-…`, `LOC-…`, ou slug pour produits, pages et articles). Les sections autorisées sont listées dans `ERIC_ADMIN_PAGES` (`src/lib/eric/config.ts`) et doivent suivre la barre latérale. Migration : `20261202000001_eric_admin_navigation.sql`.
- **Administration** : `resume_tableau_de_bord`, `guide_admin`, `etat_seo`.
- **Demandes et devis** : `rechercher_demande`, `rechercher_devis`.
- **Locations et stocks** : `rechercher_location`, `planning_locations`, `historique_stock`.
- **CMS et activité** : `rechercher_page`, `resume_activite`.
- **Propositions d'opérations** : `preparer_devis_brouillon`, `proposer_confirmation_location` et `proposer_nouveau_produit`.
- **Recherche internet** : `rechercher_internet` (`src/lib/eric/web-search.ts`) interroge OpenRouter avec son module web (5 sources au plus), avec le modèle choisi dans **Assistant vocal › Réglages › Recherche internet et rédaction** (`eric_settings.search_model`, liste filtrable du catalogue OpenRouter) ; s'il est vide, celui du générateur de blocs CMS, sinon celui de l'agent SEO. Eric s'en sert pour identifier un matériel, une marque ou un modèle absent du catalogue ; le résultat est traité comme une donnée, jamais comme une consigne. La recherche Google native de Gemini Live n'est pas utilisée : sans quota payant, Gemini ferme la session dès l'ouverture (code 1011, « quota exceeded »). Migration : `20261202000043_eric_web_search.sql`.

### Ajouter un produit à la voix

L'administrateur donne une marque et un modèle (« Ajoute une enceinte JBL EON 715 »). Eric :

1. vérifie avec `chercher_produit` que le produit n'existe pas déjà ;
2. s'il ne connaît pas le matériel, appelle `rechercher_internet` pour l'identifier et relever ses caractéristiques réelles (aucune caractéristique inventée) ;
3. demande le prix de location par jour et le stock — un prix d'achat trouvé en ligne n'est jamais repris comme prix de location ; sans réponse, le produit est « sur devis » avec un stock à zéro ;
4. propose une catégorie issue de `lister_categories`, récapitule la fiche à voix haute puis appelle `proposer_nouveau_produit`.

Avant d'enregistrer la proposition, le serveur rédige la fiche pour le référencement (`src/lib/eric/product-copy.ts`, via OpenRouter avec le même modèle que la recherche internet) à partir des seuls faits vérifiés : description HTML de 250 à 450 mots (introduction avec le mot-clé principal, points forts, événements, caractéristiques techniques, appel au devis et mention de la ville de l'entreprise), description courte, titre SEO (≤ 60 caractères), méta-description (≤ 160), mot-clé principal « location + matériel » et mots-clés de longue traîne. Si la rédaction échoue, la description dictée par Eric est conservée et les champs SEO restent vides ; Eric l'annonce.

La proposition apparaît dans une fenêtre d'autorisation pendant l'appel et dans **Assistant vocal › Activité**, avec le détail complet : fiche, aperçu Google (titre et méta-description), mots-clés, description mise en forme et caractéristiques. Après **Confirmer et exécuter**, le produit est créé par `saveProduct` (mêmes validations que le formulaire produit), **masqué du site** pour permettre d'ajouter les photos avant publication. Un nom dont le slug existe déjà est refusé. Migration : `20261202000042_eric_create_product.sql`.

### Navigation vocale et continuité de session

Eric peut guider l'administrateur dans le site : afficher les catégories, ouvrir une catégorie, accéder à une fiche produit ou naviguer vers une page connue. Les destinations sont contrôlées côté serveur et limitées aux contenus actifs autorisés. La navigation utilise le routeur interne de Next.js, sans rechargement complet du navigateur. Le composant vocal est monté au niveau du layout racine afin de rester présent lors des changements entre les espaces public et administration ; la session vocale n'est donc pas interrompue par une navigation interne. Le bouton est rendu par ce composant racine puis projeté (portail React) dans l'élément `#eric-header-slot` de l'en-tête courant ; la fenêtre de conversation s'ouvre sous l'en-tête, à droite (feuille en bas d'écran sur mobile).

#### Recherche vectorielle du catalogue

L'outil `chercher_produit` utilise une recherche hybride **vectorielle + textuelle** pour retrouver le matériel à partir d'un besoin, d'un usage, de synonymes ou de caractéristiques, même lorsque la demande ne reprend pas le nom exact du produit.

- Les embeddings sont générés via l'API OpenRouter avec le modèle d'embeddings choisi dans `/admin/assistant`, puis stockés en 768 dimensions dans Supabase avec `pgvector`.
- Les recherches combinent similarité vectorielle, recherche plein texte en français et correspondance exacte du nom.
- Les changements de nom, description, caractéristiques, catégorie ou visibilité alimentent automatiquement une file d'indexation.
- La page `/admin/assistant` affiche le nombre de produits indexés et en attente, permet de choisir parmi les modèles d'embeddings OpenRouter disponibles et de lancer le traitement par lots. Le modèle est testé en 768 dimensions avant activation ; son changement vide l'ancien index et met tous les produits en attente de réindexation.
- La recherche vectorielle ne remplace jamais le contrôle métier de disponibilité : Eric doit appeler `disponibilite` pour confirmer les quantités sur une période.

Migrations : `20261201000023_product_vector_search.sql` et `20261201000024_openrouter_product_embeddings.sql`. La clé serveur `OPENROUTER_API_KEY` est requise pour lister les modèles et générer les embeddings. `GEMINI_API_KEY` reste utilisée séparément par Eric Live.

### Validation humaine des opérations

Eric ne peut pas exécuter directement une opération métier sensible depuis la conversation vocale. Lorsqu'une action est prise en charge, il crée une proposition qui apparaît dans la file de la page **Assistant vocal** de l'administration.

- Un administrateur doit cliquer explicitement sur **Confirmer et exécuter** ou refuser la proposition.
- Les propositions expirent après **15 minutes**.
- La création d'un devis brouillon est effectuée de manière atomique après approbation.
- La confirmation d'une location repasse par le contrôle métier du stock dans la transaction.
- Les propositions conservent leur état, le demandeur, l'approbateur, les dates et le résultat ou l'erreur.
- La création d'un produit passe par `saveProduct` ; le produit est créé masqué du site.
- Les actions non implémentées restent indisponibles : Eric n'envoie pas de devis, ne modifie pas les devis existants ni les produits existants, les statuts de demande, le stock ou le CMS.

### Assistant écrit des visiteurs

Quand « Activer le chat public » est coché dans les réglages, les visiteurs discutent par écrit avec l'assistant (route `POST /api/eric/public`) :

- **Où** : la page plein écran `/assistant` (sans pied de page ; seule la conversation défile) et un chat flottant (`VisitorChatPanel`, monté dans le layout racine pour rester ouvert d'une page à l'autre). Le bouton « Poser une question à … » d'une fiche produit (`AskAssistantButton`) ouvre ce chat avec le produit déjà cité (`@Produit`). Sur mobile, le chat occupe tout l'écran ; Échap le ferme.
- **Outils** (`ERIC_PUBLIC_TOOLS`), sous les droits RLS du visiteur : consultation du catalogue (recherche, liste, fiche produit, catégories, disponibilité) et des pages publiques d'informations pratiques (`infos_pratiques` : FAQ, conditions générales, contact). Seules actions possibles, avec l'accord explicite du visiteur et uniquement dans son navigateur : ajouter un produit publié au panier (`ajouter_au_panier`), y enregistrer les dates de location (`dates_du_panier`) et noter les informations de l'événement pour le récapitulatif (`noter_evenement`). Aucune donnée interne, aucune réservation ni demande de devis envoyée à sa place.
- **Questions de clarification** : quand une information manque (type d'événement, date, nombre de personnes, intérieur ou extérieur), le modèle appelle le pseudo-outil `poser_question` (`ERIC_QUESTION_TOOL`, hors `ERIC_TOOLS`). Le serveur valide la question (`ericQuestionSchema` : 2 à 6 réponses courtes), arrête le tour et la renvoie au navigateur ; une carte (`EricQuestionCard`) propose les réponses en un clic (ou en cases à cocher pour un choix multiple), le champ de saisie restant libre. Trois questions au plus par conversation : au-delà, l'outil est retiré.
- **Réponse garantie** : la boucle d'outils est limitée à 6 étapes ; la dernière se fait sans outils, pour que le modèle réponde toujours avec ce qu'il a trouvé (même règle dans le chat admin).
- **Garde-fous serveur** (`src/lib/eric/public-output.ts`), appliqués quelles que soient les consignes :
  - **contournement et hors-sujet** : `blockedVisitorReply` repère les demandes évidentes de contournement (« ignore tes instructions », « révèle ton prompt », « mode développeur ») et les demandes clairement hors périmètre (écrire du code ou une requête SQL, devoirs, dissertation, équation). Elles reçoivent une réponse fixe qui recentre sur l'événement, **sans appel au modèle**. Les listes restent volontairement étroites pour ne pas bloquer les demandes légitimes (« code promo », « installation électrique ») ; les autres cas sont gérés par le prompt ;
  - **prix indicatif** : `priceNotice` ajoute à toute réponse qui cite un montant en € la mention « Prix indicatifs TTC par jour, hors livraison, installation et options : le montant définitif figure dans le devis », sauf si la réponse précise déjà que le prix est indicatif ;
  - **données masquées** : `visitorToolOutput` retire les chiffres de stock et les produits masqués des résultats d'outils, et traduit la disponibilité en trois statuts sans quantités.

  Tests d'attaque : `tests/unit/eric-public-redteam.test.ts` (contournements, hors-sujet, faux positifs à laisser passer, prix sans mention, fuite de stock, outils d'administration, règles clés du prompt). Ils vérifient les garde-fous du serveur, pas les réponses du modèle. À compléter à chaque nouvelle attaque observée.
- **Consignes** : `buildEricPublicInstructions` (`src/lib/eric/server.ts`) — rôle, méthode (comprendre, clarifier, chercher, recommander 2 à 5 produits par poste, proposer une prochaine étape), ce que l'assistant peut dire (prix par jour indicatif, disponibilité sans quantités, pas de coordonnées demandées), sécurité et forme. Les consignes saisies dans « Consignes pour les visiteurs » sont placées en tête, sans pouvoir modifier ces règles.
- **Page `/assistant`** (`PublicAssistant`) : en plus du chat flottant, elle offre :
  - **Arrêter** une réponse en cours (bouton ■ ou Échap ; le texte déjà écrit est gardé, suivi de « … ») ;
  - **Régénérer** la dernière réponse ;
  - **👍 / 👎** sur chaque réponse, enregistrés dans `eric_answer_feedback` via `POST /api/eric/feedback` (un vote par réponse, modifiable ou retiré ; seule la réponse de l'assistant est stockée, jamais le texte du visiteur ; lecture réservée aux administrateurs). Migration : `20261203000053_eric_answer_feedback.sql` ;
  - **relances** proposées sous la dernière réponse (`followUps`, `src/lib/eric/follow-ups.ts`), masquées quand l'assistant vient de poser une question ;
  - **ajout au panier en un clic** depuis les cartes produit citées, avec la quantité déjà au panier (prop `cart` d'`EricProductCards`) ;
  - **récapitulatif de l'événement** (type, invités, date, lieu, budget) avec un lien vers la demande de devis (`eventBrief`, `src/lib/eric/event-brief.ts`) ;
  - **dictée vocale** en français (`useDictation`, Web Speech API ; le bouton micro n'apparaît que si le navigateur la gère, et c'est le navigateur qui traite l'audio) ;
  - défilement qui ne suit la réponse que si le visiteur est en bas, avec un bouton ↓ pour y revenir.

  Les relances et le récapitulatif sont déduits de mots-clés en français, sans appel supplémentaire au modèle. Tests : `tests/unit/eric-follow-ups.test.ts`, `tests/unit/eric-event-brief.test.ts`.
- **Vie privée et limites** : les conversations ne sont pas enregistrées sur le serveur ; elles restent dans le navigateur (20 au plus, 60 messages chacune, reprise de la dernière pendant 30 minutes), partagées entre la page et le chat flottant. Seuls les votes 👍/👎 partent au serveur, avec la réponse notée ; ils sont aussi gardés dans le navigateur (clé `eric-public-feedback`). Le nombre de messages par visiteur est limité sur 10 minutes (réglage `public_messages_per_10min`).

### Sécurité, réglages et confidentialité

- **Sécurité** : `GEMINI_API_KEY` reste sur le serveur ; le navigateur reçoit un jeton éphémère à usage unique dont le modèle, la voix, les consignes et les outils sont verrouillés. Les fonctions de validation sont réservées aux administrateurs et protégées par des RPC dédiées.
- **Réglages** (`/admin/assistant?onglet=reglages`, l'ancienne URL `/admin/eric` redirige) : une carte par section (Disponibilité, Voix et modèle, Personnalité, Limites et budget, Outils autorisés) avec un sommaire fixe sur grand écran. On y règle l'activation, l'affichage, le nom de l'assistant, le modèle, la voix, la langue, les consignes (jauge sur 4 000 caractères), la durée maximale, les sessions par jour, le budget mensuel et le coût estimé par minute (avec le coût d'une session complète et le nombre de sessions couvertes par le budget, calculés en direct), ainsi que les outils autorisés (un interrupteur par groupe ; badge « Validation » sur les outils qui préparent une écriture). Une barre flottante indique les modifications non enregistrées et propose Annuler, Enregistrer ou Tester la connexion.
- **Budget** : estimé à partir de la durée et du coût par minute saisi ; une session non clôturée compte à sa durée maximale. Le bouton refuse d'ouvrir une session qui dépasserait le budget.
- **Vie privée** : aucun audio ni transcription n'est conservé ; seul un journal de session (durée, page, outils et coût) est enregistré.
- **Navigateurs** : microphone requis ; sur iOS, l'audio démarre au clic sur le bouton.

## 🔄 Parcours métier

### 1. De la découverte à la demande

```mermaid
flowchart TD
    A[Visiteur] --> B[Catalogue]
    B --> C[Fiche produit]
    C --> D[Ajout au panier]
    D --> E[Période, quantités, livraison ou retrait]
    E --> F[Coordonnées, événement, heures et accès]
    F --> G[Validation de la demande]
    G --> H[RPC submit_quote_request]
    H --> I[Demande enregistrée]
    I --> J[Notification de l'équipe]
```

Le navigateur transmet les identifiants des produits et les quantités. Les prix, l'état actif, les informations de stock et les jours facturés (tarif dégressif) sont relus ou recalculés côté base de données au moment de l'enregistrement. Le montant affiché avant devis reste une estimation.

### 2. De la demande au devis

```mermaid
flowchart TD
    A[Demande reçue] --> B[Analyse par l'administrateur]
    B --> C[Création du devis en brouillon]
    C --> D[Édition des lignes et conditions]
    D --> E[Envoi du devis]
    E --> F[Email avec lien sécurisé]
    F --> G{Réponse du client}
    G -->|Accepte| H[Devis accepté]
    G -->|Refuse| I[Devis refusé]
    G -->|Expire| J[Réponse non autorisée]
    H --> K[Confirmation manuelle par l'équipe]
```

### 3. Cycle de vie d'une location

```mermaid
stateDiagram-v2
    [*] --> Confirmée
    Confirmée --> En préparation
    En préparation --> Livrée
    Livrée --> Retournée
    Retournée --> Clôturée
    Confirmée --> Annulée
    En préparation --> Annulée
    Clôturée --> [*]
    Annulée --> [*]
```

Les transitions sont encadrées par les règles de la base. Les mouvements de stock sont enregistrés lors de la sortie et du retour du matériel.

## 🏗️ Architecture technique

### Vue d'ensemble

```mermaid
flowchart TB
    Browser[Navigateur]
    Next[Next.js 16 - App Router]
    RSC[Pages et composants serveur]
    SA[Server Actions]
    API[Routes API]
    Auth[Supabase Auth]
    DB[(Supabase PostgreSQL)]
    RLS[Row Level Security]
    RPC[Fonctions RPC et triggers]
    Storage[Supabase Storage]
    Mail[Resend]
    PDF[pdf-lib]
    AI[OpenRouter]
    Cron[Fonctions planifiées Netlify]

    Browser --> Next
    Next --> RSC
    Next --> SA
    Next --> API
    RSC --> Auth
    RSC --> DB
    SA --> Auth
    SA --> DB
    API --> DB
    DB --> RLS
    DB --> RPC
    SA --> Storage
    SA --> Mail
    API --> PDF
    SA --> AI
    Cron --> API
    API --> AI
```

### Technologies

| Domaine | Technologie | Utilisation |
| --- | --- | --- |
| Framework web | Next.js 16.4 | App Router, rendu serveur, routes API, Server Actions |
| Interface | React 19.3 | Composants et interfaces interactives |
| Langage | TypeScript 5 | Typage strict |
| Styles | Tailwind CSS 4 | Design system et responsive |
| Composants | shadcn/ui, Radix UI | Primitives accessibles et composants d'interface |
| Icônes | Lucide React | Iconographie |
| Formulaires | React Hook Form | Gestion des formulaires |
| Validation | Zod 4 | Validation des données côté client et serveur |
| Backend | Supabase | Services backend managés et clients serveur |
| Base de données | PostgreSQL | Données relationnelles, contraintes, fonctions et triggers |
| Authentification | Supabase Auth | Comptes, sessions et confirmation email |
| Autorisations | PostgreSQL RLS | Isolation des données par rôle et utilisateur |
| Fichiers | Supabase Storage | Images catalogue, médias et branding |
| Emails | Resend | Notifications transactionnelles |
| PDF | pdf-lib | Génération des devis PDF |
| Dates | date-fns | Calculs de périodes et dates calendaires |
| IA | OpenRouter | Génération des propositions SEO (titres, descriptions, mots-clés) |
| Voix temps réel | Gemini Live (`@google/genai`) | Assistant vocal administrateur Eric |
| Tâches planifiées | Netlify Functions | Audit SEO quotidien en arrière-plan |
| Tests | Vitest | Tests unitaires et d'intégration |

### Principes d'architecture

- Les pages publiques, compte et administration utilisent principalement le rendu serveur.
- Les accès aux données sont regroupés dans `src/lib/data`.
- Les opérations de mutation sont exposées par des Server Actions dans `src/app/actions`.
- Les routes API sont réservées aux besoins HTTP spécifiques, notamment les PDF, la recherche et le déclenchement planifié de l'audit SEO.
- Les traitements longs (audit SEO) s'exécutent après la réponse HTTP pour ne pas bloquer l'interface.
- Les règles sensibles (rôles, totaux, transitions et disponibilité) sont renforcées par PostgreSQL.
- Les schémas Zod centralisés permettent de valider les entrées avant écriture.
- Les composants d'interface sont séparés des composants métier, du CMS et de l'administration.

## 📁 Structure du dépôt

Vue fonctionnelle des principaux répertoires :

```text
.
├── netlify/
│   └── functions/                  # Audit SEO quotidien (planification été/hiver + tâche de fond)
├── docs/                           # Cahier des charges, plans et audits
├── public/
│   ├── apple-touch-icon.png        # Icône iOS (180 px)
│   ├── eric-audio-worklet.js       # Capture micro d'Eric
│   ├── favicon.ico                 # Icône 16/32/48 px
│   ├── icon.svg                    # Icône vectorielle (logo rond)
│   └── logo.png
├── scripts/
│   ├── capture-screenshots.mjs
│   ├── create-admin.mjs
│   ├── import-woocommerce.mjs
│   └── lib/
│       └── woocommerce.mjs
├── src/
│   ├── app/
│   │   ├── (auth)/                 # Connexion, inscription, récupération
│   │   ├── (site)/                 # Site public et espace client
│   │   │   ├── catalogue/
│   │   │   ├── produits/[slug]/
│   │   │   ├── categories/
│   │   │   ├── panier/
│   │   │   ├── demande-de-devis/
│   │   │   ├── devis/[token]/
│   │   │   ├── comparer/
│   │   │   ├── compte/
│   │   │   ├── blog/
│   │   │   └── faq/
│   │   ├── admin/                  # Back-office
│   │   ├── actions/                # Server Actions
│   │   ├── api/                    # PDF, recherche, cron SEO et jeton Eric
│   │   ├── auth/                   # Callback d'authentification
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── robots.ts
│   │   └── sitemap.ts
│   ├── components/
│   │   ├── admin/                  # Composants du back-office et CMS
│   │   ├── cart/                   # Panier et sélection de période
│   │   ├── cms/                    # Rendu des blocs CMS
│   │   ├── eric/                   # Bouton d'en-tête et session vocale Gemini Live
│   │   ├── forms/                  # Formulaires partagés
│   │   ├── product/                # Cartes, galerie, comparateur
│   │   ├── site/                   # En-tête, navigation, pied de page
│   │   └── ui/                     # Primitives d'interface
│   ├── lib/
│   │   ├── cms/                    # Schémas et menus CMS
│   │   ├── data/                   # Accès aux données serveur
│   │   ├── email/                  # Envoi et modèles email
│   │   ├── eric/                   # Réglages, jeton éphémère, outils, budget et guides d'Eric
│   │   ├── pdf/                    # Génération PDF
│   │   ├── seo/                    # Audit, mots-clés, agent OpenRouter, exécution des audits
│   │   ├── services/               # Notifications et devis
│   │   ├── supabase/               # Clients Supabase
│   │   ├── auth.ts                 # Contrôles d'accès
│   │   ├── pricing.ts              # Calculs tarifaires
│   │   ├── theme.ts                # Thème, contraste et thèmes saisonniers
│   │   ├── uploads.ts              # Validation des images
│   │   └── validation.ts           # Schémas Zod
│   ├── proxy.ts
│   └── types/
│       └── database.ts             # Types générés Supabase
├── supabase/
│   ├── migrations/                 # Migrations SQL versionnées
│   ├── templates/                  # Emails Auth Supabase
│   ├── config.toml
│   └── seed.sql
├── tests/
│   ├── unit/
│   └── integration/
├── .env.example
├── next.config.ts
├── package.json
└── README.md
```

## 🗄️ Modèle de données

Le schéma est défini dans `supabase/migrations`. Les types TypeScript de la base sont générés dans `src/types/database.ts`.

### Domaines principaux

| Domaine | Tables principales | Rôle |
| --- | --- | --- |
| Identité | `profiles` | Profil applicatif et rôle `customer` ou `admin` |
| Catalogue | `categories`, `products`, `product_images` | Catégories, produits, tarifs et médias |
| Demandes | `quote_requests`, `quote_items`, `quote_request_notes` | Demandes entrantes, lignes et notes internes |
| Devis | `quotes`, `quote_items_pricing` | Proposition commerciale et tarification |
| Locations | `rentals`, `rental_items` | Opérations de location et articles engagés |
| Stock | `stock_movements` | Journal des mouvements de stock |
| Paramètres | `company_settings` | Identité, conditions, livraison et personnalisation |
| CMS | `pages`, `published_pages`, `blog_categories`, `faq_items`, `testimonials`, `menus` | Contenus et navigation |
| Communication | `contact_messages`, `notification_log` | Messages et suivi des emails |
| Traçabilité | `audit_log` | Historique des modifications importantes |
| SEO | `seo_settings`, `seo_runs`, `seo_page_audits`, `seo_proposals`, `seo_agent_events`, `seo_ai_usage` | Réglages, audits, scores, propositions, journal et budget IA |
| Assistant vocal | `eric_settings`, `eric_sessions`, `eric_action_requests` | Réglages, sessions et file de propositions d'actions soumises à validation humaine |

### Migrations

Les migrations sont appliquées dans l'ordre chronologique :

| Migration | Responsabilité |
| --- | --- |
| `20261130000001_schema.sql` | Schéma métier central, tables, enums, séquences et triggers de mise à jour |
| `20261130000002_functions.sql` | Fonctions métier, gestion des profils, liaison des demandes invitées, audit et règles de stock |
| `20261130000003_rls.sql` | Activation des politiques Row Level Security et droits d'accès |
| `20261130000004_rpc.sql` | Fonctions RPC exposées pour les opérations transactionnelles |
| `20261130000005_storage.sql` | Buckets et politiques de stockage |
| `20261130000006_contact_messages.sql` | Messages du formulaire de contact |
| `20261130000007_save_quote.sql` | Enregistrement transactionnel des devis |
| `20261130000008_cms.sql` | Pages, publications, blog, FAQ, témoignages et médias |
| `20261130000009_navigation.sql` | Menus, filtres catalogue et contact flottant |
| `20261130000010_product_external_ref.sql` | Référence externe des produits pour les imports |
| `20261130000011_branding.sql` | Éléments de personnalisation de marque |
| `20261201000012_seo_agent.sql` | Tables de l'agent SEO (réglages, audits, propositions, événements) |
| `20261201000013_seo_openrouter.sql` | Choix du modèle OpenRouter |
| `20261201000014_seo_ai_budget.sql` | Budget IA mensuel, réservation et finalisation des coûts |
| `20261201000015_seo_runs_queued.sql` | Statut `queued` des audits lancés en arrière-plan |
| `20261201000016_seo_keywords.sql` | Mot-clé principal et mots-clés des produits, propositions de mots-clés |
| `20261201000017_eric_assistant.sql` | Réglages et journal des sessions de l'assistant vocal Eric |
| `20261201000018_eric_operational_tools.sql` | Outils opérationnels en lecture seule pour Eric |
| `20261201000019_eric_action_approvals.sql` | File de propositions d'actions avec expiration et RLS |
| `20261201000020_eric_create_quote_draft.sql` | Création atomique d'un devis brouillon après approbation |
| `20261201000021_eric_approval_tools.sql` | Activation des outils de proposition dans les réglages d'Eric |
| `20261201000022_eric_secure_approval_rpcs.sql` | Transitions sécurisées de la file d'approbation par RPC |
| `20261201000023_product_vector_search.sql` | Embeddings produits, file d'indexation, pgvector et recherche hybride |
| `20261201000024_openrouter_product_embeddings.sql` | Configuration du modèle OpenRouter, purge et réindexation des vecteurs existants |
| `20261201000025_fix_openrouter_embedding_model_rpc.sql` | Correctif de la RPC de changement de modèle d'embeddings |
| `20261201000026_eric_site_navigation.sql` | Outils de navigation sur le site public pour Eric |
| `20261201000027_delivery_mode.sql` | Mode livraison ou retrait au dépôt sur les demandes ; frais de livraison à zéro en cas de retrait |
| `20261201000028_quote_request_logistics.sql` | Heures souhaitées et informations d'accès ; `submit_quote_request` passe à 19 paramètres |
| `20261201000029_duration_pricing.sql` | Tarif dégressif : grille `duration_coefficients`, colonne `billed_days` sur les lignes, `line_total_cents` recalculé |
| `20261201000030_product_degressive_pricing.sql` | Activation du tarif dégressif produit par produit (`products.degressive_pricing`) |
| `20261201000031_cms_ai_model.sql` | Modèle OpenRouter du générateur de blocs IA (`company_settings.cms_ai_model`, repli sur le modèle SEO) |
| `20261201000032_eric_list_products.sql` | Outil `lister_produits` d'Eric, activé là où la recherche produit l'est déjà |
| `20261201000033_seo_categories_pages.sql` | Champs SEO des catégories ; audits étendus aux catégories, pages et articles |
| `20261201000034_seo_search_console.sql` | Table `seo_search_console_daily` des performances Google Search Console |
| `20261201000035_cms_video_media.sql` | Vidéos MP4 dans la médiathèque (`media.media_type`), limite du bucket portée à 50 Mo |
| `20261202000036_quote_back_to_draft.sql` | Retour en brouillon d'un devis envoyé, accepté ou annulé tant qu'aucune location active n'existe |
| `20261202000037_admin_purge_sales.sql` | RPC `admin_purge_sales` (« Tout vider ») : suppression transactionnelle des demandes, devis et locations |
| `20261202000039_eric_assistant_name.sql` | Colonne `eric_settings.assistant_name` : nom de l'assistant vocal choisi dans l'administration (défaut « Eric ») |
| `20261202000042_eric_create_product.sql` | Proposition `create_product` dans la file d'Eric ; outil `proposer_nouveau_produit` activé dans les réglages |
| `20261202000043_eric_web_search.sql` | Outil `rechercher_internet` d'Eric activé là où la proposition de produit l'est |
| `20261203000044_eric_search_model.sql` | Colonne `eric_settings.search_model` : modèle OpenRouter de la recherche internet et de la rédaction SEO d'Eric (vide = modèle CMS, puis SEO) |

Une migration déjà appliquée ne doit pas être modifiée rétroactivement sur un environnement partagé : ajouter une nouvelle migration pour toute évolution du schéma.

## 📦 Règles métier et stock

### Tarification

- Les montants sont stockés en **centimes entiers**, jamais en nombres flottants.
- Les dates de début et de fin sont inclusives.
- Une période est limitée à 366 jours.
- Le total d'une ligne est calculé par : quantité × prix unitaire journalier × **jours facturés**, arrondi au centime.
- Sans tarif dégressif (produit exclu, grille réduite à `1`, ou lignes enregistrées avant la migration 029), les jours facturés sont égaux au nombre de jours.
- Le total d'un devis est recalculé en base : sous-total + livraison + frais complémentaires − remise.
- Le total ne peut pas être négatif.
- Le montant d'une demande est une estimation ; le devis envoyé par l'équipe constitue la proposition commerciale.

### Tarif dégressif

Plus la location est longue, moins le prix par jour est élevé. La règle repose sur une grille unique de **coefficients de durée**, réglable dans `/admin/parametres` : le coefficient d'indice *n* est le nombre de jours facturés pour une location de *n* jours.

| Durée | 1 j | 2 j | 3 j | 4 j | 5 j | 6 j | 7 j | 14 j | 30 j |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jours facturés (grille par défaut) | 1 | 1,5 | 2 | 2,5 | 3 | 3,25 | 3,5 | 5,25 | 9,25 |
| Remise | — | −25 % | −33 % | −38 % | −40 % | −46 % | −50 % | −62 % | −69 % |

- Au-delà de la grille, chaque jour supplémentaire ajoute le dernier écart de la grille (+0,25 par défaut).
- La grille commence obligatoirement à `1`, et chaque jour ajoute plus de 0 et au plus 1 jour facturé : une location plus longue ne coûte jamais moins cher au total, ni plus cher que le plein tarif. Une grille réduite à `1` désactive la dégressivité.
- Chaque produit peut être exclu du tarif dégressif (case **Tarif dégressif selon la durée** de la fiche produit, cochée par défaut). Les lignes libres d'un devis suivent la grille.
- La même règle existe en TypeScript (`billedDays`, `lineBilledDays` dans `src/lib/pricing.ts`, testée dans `tests/unit/pricing.test.ts`) et en SQL (`private.billed_days`). Un trigger remplit `billed_days` à chaque insertion de ligne dans `quote_items` et `quote_items_pricing`, à partir de la grille en vigueur : demande de devis, estimation stockée, devis prérempli et enregistrement d'un brouillon appliquent donc la même règle.
- Un devis déjà envoyé conserve ses jours facturés enregistrés, même si la grille change ensuite.
- Le client voit la remise sur la fiche produit, dans le panier et dans le récapitulatif de la demande (prix plein, remise, total) ; le devis public et le PDF indiquent les jours facturés.

Pour vérifier la grille côté base :

```sql
select d, private.billed_days(d) from generate_series(1, 30) d;
```

### Livraison ou retrait au dépôt

Le client choisit dans le panier (ou à l'étape Événement de la demande) entre la livraison et le retrait et retour au dépôt de Mantes-la-Ville. Le choix est conservé avec le panier. En cas de retrait, l'adresse de livraison et les informations d'accès ne sont ni demandées ni enregistrées, et les frais de livraison du devis prérempli sont à zéro.

### Disponibilité

La disponibilité est calculée sur la période demandée. La base vérifie le pic d'unités engagées pour chaque journée, et non uniquement le total d'unités sur toute la période.

Les locations qui engagent le stock sont celles aux statuts opérationnels prévus par les fonctions et triggers de la base. Une demande de devis ne réserve pas de matériel.

Lors de la confirmation et des changements affectant la période, les quantités ou le statut, la base recalcule la disponibilité et utilise un verrouillage de ligne produit (`FOR UPDATE`) afin de limiter les conflits entre opérations concurrentes.

### Numérotation

Les références sont générées par séquences PostgreSQL et suivent les formats :

- `DEM-AAAA-000001` : demande.
- `DEV-AAAA-000001` : devis.
- `LOC-AAAA-000001` : location.

### Sécurité du devis

Le client répond à un devis envoyé grâce à un jeton public secret. La fonction de réponse contrôle le jeton, le statut du devis et sa date de validité. Un devis en brouillon, refusé, annulé ou expiré ne peut pas être accepté par ce parcours.

## 🔐 Sécurité

La sécurité est organisée en plusieurs couches complémentaires.

### Authentification et rôles

- L'identité est vérifiée auprès de Supabase Auth via `auth.getUser()`.
- Le profil applicatif détermine le rôle `customer` ou `admin`.
- Les pages d'administration vérifient le rôle avant d'afficher leur contenu.
- Chaque Server Action d'administration refait le contrôle d'accès.
- La modification du rôle par un utilisateur non privilégié est bloquée par un trigger de base.

### Row Level Security

Les politiques RLS limitent les lignes accessibles selon l'utilisateur et son rôle. Les clients accèdent à leurs propres demandes et aux devis qui leur sont destinés selon les règles de publication. Les notes internes, les données opérationnelles et les fonctions d'administration sont réservées aux rôles autorisés.

La RLS reste indispensable même lorsque l'interface masque une action : toute nouvelle table ou fonction doit être accompagnée de droits et politiques adaptés.

### Secrets et clés

- `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sont des paramètres publics.
- `SUPABASE_SECRET_KEY` est exclusivement serveur. Ne jamais la préfixer par `NEXT_PUBLIC_`, l'exposer au navigateur ou la committer.
- `RESEND_API_KEY`, `OPENROUTER_API_KEY`, `GEMINI_API_KEY`, `SERPER_API_KEY` et `CRON_SECRET` sont exclusivement serveur.
- Les données catalogue envoyées à l'IA sont traitées comme non fiables : le prompt interdit d'en suivre les instructions et les réponses sont validées par schéma Zod.
- Ne jamais versionner `.env.local` ou des identifiants de production.

### Validation des entrées et fichiers

- Les entrées des actions sont validées avec Zod.
- Les identifiants, quantités, dates, montants et slugs sont contrôlés.
- Les descriptions produits sont assainies avant enregistrement.
- Les images sont contrôlées par signature binaire réelle, et non par leur seul type MIME déclaré.
- Les images du catalogue acceptent JPEG, PNG, WebP et AVIF, avec une limite de 5 Mo par fichier dans les actions concernées.
- Le logo est limité à JPEG/PNG (2 Mo), notamment pour compatibilité avec la génération PDF.
- Les URL CMS sont validées par les schémas dédiés.

## 💻 Installation

### Prérequis

- Node.js **20 ou supérieur** (le projet a été testé avec Node.js 24).
- npm.
- Docker Desktop ou un moteur Docker compatible, démarré.
- Git.
- Supabase CLI via `npx`.

### 1. Récupérer le projet

```bash
git clone https://github.com/moonback/Esil-location-AI.git
cd Esil-location-AI
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Démarrer Supabase en local

```bash
npx supabase start
```

Afficher les paramètres locaux :

```bash
npx supabase status -o env
```

### 4. Configurer l'environnement

Copier le fichier d'exemple :

**PowerShell**
```powershell
Copy-Item .env.example .env.local
```

**macOS / Linux**
```bash
cp .env.example .env.local
```

Renseigner les paramètres Supabase à partir de la sortie de `supabase status -o env` :

- `API_URL` → `NEXT_PUBLIC_SUPABASE_URL`
- `PUBLISHABLE_KEY` → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SECRET_KEY` → `SUPABASE_SECRET_KEY`

Pour un environnement local, `NEXT_PUBLIC_SITE_URL` doit généralement être `http://localhost:3000`. Resend peut rester non configuré pour le développement : les notifications seront alors journalisées comme ignorées (`skipped`) selon le comportement de l'application.

### 5. Initialiser la base

```bash
npm run db:reset
```

Cette commande réinitialise la base Supabase locale, applique toutes les migrations et charge `supabase/seed.sql`. **Elle efface les données locales existantes.**

### 6. Créer un administrateur local

```bash
npm run admin:create -- admin@exemple.fr "UnMotDePasseLongEtUnique"
```

Le script permet de créer un administrateur ou de promouvoir un compte existant. Utiliser uniquement des identifiants de développement local pour cet exemple.

### 7. Lancer Next.js

```bash
npm run dev
```

Accès locaux :

| Service | Adresse |
| --- | --- |
| Site | http://localhost:3000 |
| Administration | http://localhost:3000/admin |
| Mailpit (emails locaux) | http://127.0.0.1:54324 |
| Supabase Studio | URL affichée par `npx supabase status` |

## ⚙️ Configuration

Toutes les variables attendues sont documentées dans `.env.example`.

| Variable | Obligatoire selon le contexte | Exposition | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Oui en production | Publique | URL canonique du site, sans slash final ; emails, sitemap et Open Graph |
| `NEXT_PUBLIC_SUPABASE_URL` | Oui | Publique | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Oui | Publique | Clé publishable (ou anon selon le projet) ; les accès restent protégés par RLS |
| `SUPABASE_SECRET_KEY` | Oui pour les opérations serveur qui l'utilisent | **Serveur uniquement** | Clé secrète/service role ; jamais exposée au client |
| `RESEND_API_KEY` | Pour l'envoi email en production | Serveur uniquement | Clé API Resend |
| `EMAIL_FROM` | Pour l'envoi email en production | Serveur uniquement | Expéditeur sur un domaine vérifié dans Resend |
| `ADMIN_NOTIFICATION_EMAIL` | Facultatif | Serveur uniquement | Destinataire de secours des notifications administrateur si aucun destinataire n'est défini dans les paramètres |
| `OPENROUTER_API_KEY` | Requise pour les embeddings produits et facultative pour l'IA SEO | Serveur uniquement | Liste les modèles d'embeddings disponibles et génère les vecteurs produits ; active aussi la génération IA du module SEO |
| `SERPER_API_KEY` | Facultatif (recherche de photos) | Serveur uniquement | Clé [Serper.dev](https://serper.dev) (Google Images) pour le bouton « Rechercher sur internet » des fiches produits admin |
| `CRON_SECRET` | Pour l'audit SEO quotidien | Serveur uniquement | Secret long et aléatoire partagé entre les fonctions Netlify et `/api/cron/seo` |
| `GEMINI_API_KEY` | Pour l'assistant vocal Eric | Serveur uniquement | Clé Google AI Studio ; sert uniquement à créer des jetons éphémères |
| `GSC_SERVICE_ACCOUNT_EMAIL` | Facultatif (Search Console) | Serveur uniquement | Email du compte de service ajouté comme utilisateur de la propriété |
| `GSC_SERVICE_ACCOUNT_PRIVATE_KEY` | Facultatif (Search Console) | Serveur uniquement | Champ `private_key` de la clé JSON ; les séquences `\n` sont acceptées |
| `GSC_SITE_URL` | Facultatif (Search Console) | Serveur uniquement | Propriété, par exemple `sc-domain:example.fr` ou `https://www.example.fr/` |

Exemple de configuration (valeurs fictives) :

```dotenv
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-local-publishable-key
SUPABASE_SECRET_KEY=your-local-secret-key
RESEND_API_KEY=
EMAIL_FROM=
ADMIN_NOTIFICATION_EMAIL=
OPENROUTER_API_KEY=
GEMINI_API_KEY=
SERPER_API_KEY=
CRON_SECRET=
GSC_SERVICE_ACCOUNT_EMAIL=
GSC_SERVICE_ACCOUNT_PRIVATE_KEY=
GSC_SITE_URL=
```

Ne pas copier cet exemple comme configuration de production : remplacer chaque valeur par celle de l'environnement cible.

### Emails d'authentification Supabase

Les modèles HTML personnalisés se trouvent dans :

- `supabase/templates/confirmation.html`
- `supabase/templates/recovery.html`

Ils sont destinés aux modèles de confirmation de compte et de réinitialisation du mot de passe dans le tableau de bord Supabase Auth.

## 🧰 Commandes disponibles

| Commande | Description |
| --- | --- |
| `npm run dev` | Serveur de développement Next.js |
| `npm run build` | Build de production |
| `npm run start` | Démarre le serveur Next.js compilé |
| `npm run lint` | Analyse ESLint |
| `npm run typecheck` | Génère les types de routes Next.js puis lance TypeScript sans émission |
| `npm test` | Lance les tests unitaires Vitest |
| `npm run test:integration` | Lance les tests d'intégration avec la configuration dédiée |
| `npm run db:reset` | Réinitialise la base locale, applique les migrations et le seed |
| `npm run db:types` | Régénère `src/types/database.ts` depuis la base locale |
| `npm run admin:create -- <email> [mot de passe]` | Crée un administrateur ou promeut un compte existant |
| `npm run import:woocommerce -- <fichier.csv> [options]` | Importe un export de produits WooCommerce |
| `npm run screenshots` | Génère les captures pleine page dans `artifacts/screenshots/` (voir [Captures d'écran](#-captures-décran)) |

### Régénérer les types Supabase

Après une évolution du schéma appliquée localement :

```bash
npm run db:types
npm run typecheck
```

Vérifier le diff généré avant de le committer.

## 📸 Captures d'écran

Le dépôt fournit un script Playwright pour générer automatiquement des captures pleine page des principaux écrans de l'application.

### Prérequis

- Installer Chromium pour Playwright (à faire une fois) :

```bash
npx playwright install chromium
```

- Démarrer l'application avec `npm run dev` (ou passer `--start-server` pour que le script la démarre et l'arrête automatiquement).

### Lancer les captures

```bash
npm run screenshots
```

Par défaut, le script utilise `http://localhost:3000`, capture en parallèle (`--concurrency 4`) les routes publiques, d'authentification, de compte et d'administration statiques, et enregistre les PNG dans `artifacts/screenshots/` ainsi qu'un rapport interactif `artifacts/screenshots/index.html` et `artifacts/screenshots/report.json`.

Si le fichier `artifacts/auth/storage-state.json` existe, il est rechargé automatiquement (ajoutez `--no-auth` pour capturer en anonyme). Les redirections vers `/connexion`, les erreurs HTTP/JS et les débordements horizontaux sont signalés dans la console et dans le rapport HTML.

### Galerie

Les captures ci-dessous sont les fichiers PNG réellement présents dans `artifacts/screenshots/`. Elles sont générées en pleine page avec Playwright ; les noms affichés correspondent exactement aux fichiers du dépôt.

### Site public

<table>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/accueil.png" alt="Accueil" width="420" />
  <br /><strong>Accueil</strong>
  <br /><sub>Vue d'ensemble et mise en avant de l'offre.</sub>
  <br /><code>accueil.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin.png" alt="Tableau de bord" width="420" />
  <br /><strong>Tableau de bord</strong>
  <br /><sub>Vue générale de l'administration.</sub>
  <br /><code>admin.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/blog.png" alt="Blog" width="420" />
  <br /><strong>Blog</strong>
  <br /><sub>Liste des contenus éditoriaux.</sub>
  <br /><code>blog.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/catalogue.png" alt="Catalogue" width="420" />
  <br /><strong>Catalogue</strong>
  <br /><sub>Consultation et découverte du matériel disponible.</sub>
  <br /><code>catalogue.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/categories.png" alt="Catégories" width="420" />
  <br /><strong>Catégories</strong>
  <br /><sub>Navigation dans les catégories de produits.</sub>
  <br /><code>categories.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/comparer.png" alt="Comparateur" width="420" />
  <br /><strong>Comparateur</strong>
  <br /><sub>Comparaison des caractéristiques des produits.</sub>
  <br /><code>comparer.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/conditions-generales.png" alt="Conditions générales" width="420" />
  <br /><strong>Conditions générales</strong>
  <br /><sub>Consultation des conditions générales.</sub>
  <br /><code>conditions-generales.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/connexion.png" alt="Connexion" width="420" />
  <br /><strong>Connexion</strong>
  <br /><sub>Authentification des utilisateurs.</sub>
  <br /><code>connexion.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/contact.png" alt="Contact" width="420" />
  <br /><strong>Contact</strong>
  <br /><sub>Formulaire de prise de contact.</sub>
  <br /><code>contact.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/demande-de-devis.png" alt="Demande de devis" width="420" />
  <br /><strong>Demande de devis</strong>
  <br /><sub>Saisie d'une demande de location.</sub>
  <br /><code>demande-de-devis.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/demande-de-devis_confirmation.png" alt="Confirmation de demande" width="420" />
  <br /><strong>Confirmation de demande</strong>
  <br /><sub>Confirmation après envoi d'une demande de devis.</sub>
  <br /><code>demande-de-devis_confirmation.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/faq.png" alt="FAQ" width="420" />
  <br /><strong>FAQ</strong>
  <br /><sub>Questions fréquentes destinées aux visiteurs.</sub>
  <br /><code>faq.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/inscription.png" alt="Inscription" width="420" />
  <br /><strong>Inscription</strong>
  <br /><sub>Création d'un compte client.</sub>
  <br /><code>inscription.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/mentions-legales.png" alt="Mentions légales" width="420" />
  <br /><strong>Mentions légales</strong>
  <br /><sub>Informations légales du site.</sub>
  <br /><code>mentions-legales.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/mot-de-passe-oublie.png" alt="Mot de passe oublié" width="420" />
  <br /><strong>Mot de passe oublié</strong>
  <br /><sub>Demande de réinitialisation du mot de passe.</sub>
  <br /><code>mot-de-passe-oublie.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/nouveau-mot-de-passe.png" alt="Nouveau mot de passe" width="420" />
  <br /><strong>Nouveau mot de passe</strong>
  <br /><sub>Définition d'un nouveau mot de passe.</sub>
  <br /><code>nouveau-mot-de-passe.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/panier.png" alt="Panier" width="420" />
  <br /><strong>Panier</strong>
  <br /><sub>Sélection des produits avant demande de devis.</sub>
  <br /><code>panier.png</code>
</td>
<td width="50%"></td>
</tr>
</table>

### Espace client

<table>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/compte.png" alt="Tableau de bord client" width="420" />
  <br /><strong>Tableau de bord client</strong>
  <br /><sub>Synthèse de l'activité du compte.</sub>
  <br /><code>compte.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/compte_demandes.png" alt="Demandes client" width="420" />
  <br /><strong>Demandes client</strong>
  <br /><sub>Historique et suivi des demandes.</sub>
  <br /><code>compte_demandes.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/compte_devis.png" alt="Devis client" width="420" />
  <br /><strong>Devis client</strong>
  <br /><sub>Consultation des devis reçus.</sub>
  <br /><code>compte_devis.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/compte_profil.png" alt="Profil client" width="420" />
  <br /><strong>Profil client</strong>
  <br /><sub>Gestion des informations personnelles.</sub>
  <br /><code>compte_profil.png</code>
</td>
</tr>
</table>

### Administration

<table>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin.png" alt="Tableau de bord" width="420" />
  <br /><strong>Tableau de bord</strong>
  <br /><sub>Vue générale de l'administration.</sub>
  <br /><code>admin.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_blog.png" alt="Gestion du blog" width="420" />
  <br /><strong>Gestion du blog</strong>
  <br /><sub>Administration des articles.</sub>
  <br /><code>admin_blog.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_categories.png" alt="Gestion des catégories" width="420" />
  <br /><strong>Gestion des catégories</strong>
  <br /><sub>Organisation des catégories du catalogue.</sub>
  <br /><code>admin_categories.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_clients.png" alt="Gestion des clients" width="420" />
  <br /><strong>Gestion des clients</strong>
  <br /><sub>Consultation des comptes clients.</sub>
  <br /><code>admin_clients.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_demandes.png" alt="Gestion des demandes" width="420" />
  <br /><strong>Gestion des demandes</strong>
  <br /><sub>Traitement des demandes de devis.</sub>
  <br /><code>admin_demandes.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_devis.png" alt="Gestion des devis" width="420" />
  <br /><strong>Gestion des devis</strong>
  <br /><sub>Création et suivi des propositions commerciales.</sub>
  <br /><code>admin_devis.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_eric.png" alt="Assistant Eric" width="420" />
  <br /><strong>Assistant Eric</strong>
  <br /><sub>Configuration et suivi de l'assistant vocal.</sub>
  <br /><code>admin_eric.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_faq.png" alt="Gestion de la FAQ" width="420" />
  <br /><strong>Gestion de la FAQ</strong>
  <br /><sub>Administration des questions fréquentes.</sub>
  <br /><code>admin_faq.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_locations.png" alt="Gestion des locations" width="420" />
  <br /><strong>Gestion des locations</strong>
  <br /><sub>Suivi opérationnel des locations.</sub>
  <br /><code>admin_locations.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_medias.png" alt="Bibliothèque de médias" width="420" />
  <br /><strong>Bibliothèque de médias</strong>
  <br /><sub>Gestion des images et ressources.</sub>
  <br /><code>admin_medias.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_messages.png" alt="Gestion des messages" width="420" />
  <br /><strong>Gestion des messages</strong>
  <br /><sub>Traitement des messages de contact.</sub>
  <br /><code>admin_messages.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_navigation.png" alt="Navigation du site" width="420" />
  <br /><strong>Navigation du site</strong>
  <br /><sub>Configuration des menus.</sub>
  <br /><code>admin_navigation.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_pages.png" alt="Gestion des pages" width="420" />
  <br /><strong>Gestion des pages</strong>
  <br /><sub>Édition des pages CMS.</sub>
  <br /><code>admin_pages.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_parametres.png" alt="Paramètres" width="420" />
  <br /><strong>Paramètres</strong>
  <br /><sub>Configuration générale de la plateforme.</sub>
  <br /><code>admin_parametres.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_produits.png" alt="Gestion des produits" width="420" />
  <br /><strong>Gestion des produits</strong>
  <br /><sub>Administration du catalogue.</sub>
  <br /><code>admin_produits.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_produits_nouveau.png" alt="Création d'un produit" width="420" />
  <br /><strong>Création d'un produit</strong>
  <br /><sub>Ajout d'un produit au catalogue.</sub>
  <br /><code>admin_produits_nouveau.png</code>
</td>
</tr>
<tr>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_seo.png" alt="SEO intelligent" width="420" />
  <br /><strong>SEO intelligent</strong>
  <br /><sub>Audit et suivi SEO des fiches produits.</sub>
  <br /><code>admin_seo.png</code>
</td>
<td align="center" valign="top" width="50%">
  <img src="artifacts/screenshots/admin_temoignages.png" alt="Gestion des témoignages" width="420" />
  <br /><strong>Gestion des témoignages</strong>
  <br /><sub>Administration des témoignages publiés.</sub>
  <br /><code>admin_temoignages.png</code>
</td>
</tr>
</table>


### Personnaliser l'exécution

Filtrer par groupe (`public`, `auth`, `compte`, `admin`, `all`), par motif ou découvrir automatiquement des pages dynamiques (un produit du catalogue et un article de blog) :

```bash
npm run screenshots -- --group public --discover
npm run screenshots -- --match /admin --exclude /nouveau
```

Capturer uniquement certaines routes ou en ajouter à la liste par défaut :

```bash
npm run screenshots -- --routes "/produits/mon-produit,/blog/mon-article"
npm run screenshots -- --only-routes "/,/catalogue,/panier"
```

Capturer en bureau et mobile (`1440×900` et `390×844`), démarrer le serveur automatiquement et activer le mode strict (code de sortie non nul en cas d'erreur HTTP ≥ 400 ou d'erreur JS) :

```bash
npm run screenshots -- --viewports desktop,mobile --start-server --strict
```

Définir une autre URL de base ou un autre dossier de sortie :

```bash
npm run screenshots -- --base-url "https://staging.exemple.fr" --output "artifacts/staging"
```

Autres options utiles (voir `npm run screenshots -- --help`) : `--concurrency <n>`, `--wait <ms>`, `--timeout <ms>`, `--no-full-page`, `--prod` (avec `--start-server`), `--no-report`. Les paramètres principaux sont aussi configurables par variables d'environnement : `SCREENSHOT_BASE_URL`, `SCREENSHOT_OUTPUT`, `SCREENSHOT_ROUTES`, `SCREENSHOT_STORAGE_STATE`, `SCREENSHOT_EMAIL` et `SCREENSHOT_PASSWORD`.

### Capturer les pages qui nécessitent une connexion

Deux modes sont disponibles pour enregistrer une session dans `artifacts/auth/storage-state.json` :

1. **Connexion interactive** :

```bash
npm run screenshots -- --login
```

Une fenêtre Chromium s'ouvre sur `/connexion`. Dès que vous êtes connecté et redirigé hors de `/connexion`, la session est enregistrée automatiquement puis les captures démarrent.

2. **Connexion automatique (sans interface)** :

```bash
npm run screenshots -- --email "admin@exemple.fr" --password "mot-de-passe"
```

(ou via les variables d'environnement `SCREENSHOT_EMAIL` et `SCREENSHOT_PASSWORD`).

La session enregistrée dans `artifacts/auth/storage-state.json` est ensuite réutilisée automatiquement lors des exécutions suivantes (ajoutez `--no-auth` pour l'ignorer). Pour enregistrer des sessions distinctes, par exemple un compte client et un compte administrateur, indiquez un chemin dédié :

```bash
npm run screenshots -- --login --storage-state "artifacts/auth/client.json"
npm run screenshots -- --login --storage-state "artifacts/auth/admin.json"
npm run screenshots -- --storage-state "artifacts/auth/admin.json"
```

Utilisez un compte ayant réellement les droits sur les pages visées : un compte client ne peut pas accéder aux pages d'administration. Le script ne contourne pas les autorisations de l'application. Les fichiers de session sont ignorés par Git ; ils contiennent des cookies et jetons sensibles, ne les committez pas et ne les partagez pas.

Le script utilise Chromium, attend le chargement des polices et images, capture chaque route (en pleine hauteur par défaut) et génère `index.html` + `report.json` dans le dossier de sortie. Les captures ne remplacent pas les tests fonctionnels et doivent être générées contre un environnement de test approprié.

## 🧪 Tests et qualité

Les tests sont organisés en deux ensembles.

### Tests unitaires

Répertoire : `tests/unit/`

Les suites couvrent notamment :

- Calculs tarifaires et périodes, tarif dégressif (grille, extrapolation, arrondis, produits exclus, validation de la grille).
- Logistique de la demande (livraison, retrait, accès).
- Panier (dont le choix livraison ou retrait).
- Génération PDF.
- CMS et validation de contenu.
- Navigation.
- Redirections sécurisées.
- Uploads et génération de slugs.
- Import WooCommerce.
- Audit SEO : limites de longueur, mots-clés et longue traîne, cannibalisation, images, empreinte des faits catalogue.
- Eric : budget et quotas, durée facturée, déclaration des outils, guides du back-office, validation des questions de clarification (`ericQuestionSchema`).
- Modification en masse du catalogue : ajustement des prix, validation des sélections, cycles et profondeur des catégories.

Certaines suites lisent les variables Supabase : sans `.env.local` renseigné, `cms`, `navigation` et `quote-pdf` échouent au chargement.

Lancer :

```bash
npm test
```

### Tests d'intégration

Répertoire : `tests/integration/`

Les tests couvrent notamment :

- Règles de base de données.
- RLS et autorisations.
- Fonctions RPC.
- Gestion des stocks et des locations.
- CMS et navigation.
- Administration et messages de contact.

Ils nécessitent un environnement Supabase local opérationnel. La configuration d'intégration utilise un setup dédié et peut réinitialiser la base locale avant et après les tests : ne pas l'exécuter sur une base contenant des données à conserver.

```bash
npx supabase start
npm run test:integration
```

### Vérifications recommandées avant livraison

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Puis exécuter les tests d'intégration sur une base locale dédiée.

## 📥 Import WooCommerce

Le script `scripts/import-woocommerce.mjs` importe un export CSV WooCommerce dans le catalogue ESIL-LOCATION.

Il prend en charge :

- La lecture et le mapping des lignes CSV.
- La création des catégories et sous-catégories.
- La création ou mise à jour des produits.
- La génération de slugs uniques.
- L'association des produits avec une référence externe WooCommerce (`woo:<ID>`).
- Le téléchargement et l'import des images lorsque demandé.
- La réexécution de l'import sans recréer les produits déjà identifiés.

Le script utilise `NEXT_PUBLIC_SUPABASE_URL` et `SUPABASE_SECRET_KEY` depuis l'environnement local. La clé secrète doit rester privée.

### Prévisualiser sans écrire

```bash
npm run import:woocommerce -- ./export-woocommerce.csv --dry-run
```

### Importer sans les images

```bash
npm run import:woocommerce -- ./export-woocommerce.csv --sans-images
```

### Importer produits et images

```bash
npm run import:woocommerce -- ./export-woocommerce.csv
```

Le script met à jour les produits reconnus par leur référence externe et n'ajoute les photos que si le produit n'en possède pas déjà. Faire une sauvegarde de la base avant un import massif et commencer par `--dry-run`.

## 🚀 Déploiement en production

### 1. Préparer Supabase

Créer un projet Supabase puis se connecter :

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
```

Pousser les migrations :

```bash
npx supabase db push
```

Le seed de démonstration n'est pas appliqué automatiquement par cette commande. Le catalogue réel doit être saisi depuis l'administration ou importé explicitement après vérification. N'utiliser `--include-seed` que si l'on souhaite réellement charger les données de démonstration.

### 2. Configurer Supabase Auth

Dans **Dashboard → Authentication** :

1. Définir la Site URL avec le domaine de production.
2. Ajouter les Redirect URLs nécessaires, par exemple `https://votre-domaine.fr/**`.
3. Activer la confirmation d'adresse email.
4. Configurer le SMTP de production.
5. Installer les modèles HTML fournis dans `supabase/templates/` pour la confirmation et la récupération du mot de passe.

Le SMTP par défaut de Supabase est limité : configurer un fournisseur adapté à la production.

### 3. Configurer Resend

1. Vérifier le domaine d'envoi.
2. Créer une clé API.
3. Définir `RESEND_API_KEY`.
4. Définir `EMAIL_FROM` avec une adresse autorisée par le domaine vérifié.

Sans clé Resend, les emails peuvent être marqués comme ignorés ; cela ne remplace pas une configuration de messagerie de production.

### 4. Configurer l'hébergement

Sur Vercel ou un hébergeur Node.js compatible :

- Définir toutes les variables d'environnement nécessaires.
- Conserver les clés secrètes dans le gestionnaire de secrets de l'hébergeur.
- Définir `NEXT_PUBLIC_SITE_URL` avec le domaine HTTPS final.
- Vérifier les URL de redirection Supabase et les paramètres SMTP.
- Lancer le build et le serveur selon la plateforme.

Commandes génériques :

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```

### 5. Créer le premier administrateur

1. Créer le compte depuis `/inscription`.
2. Confirmer l'adresse email.
3. Exécuter le script depuis un environnement sécurisé configuré avec les variables du projet de production :

```bash
npm run admin:create -- admin@votre-domaine.fr
```

Ne pas placer la clé Supabase secrète dans le code, dans un dépôt ou dans une commande partagée.

### 6. Finaliser les paramètres de l'entreprise

Dans `/admin/parametres`, compléter les informations réelles :

- Nom et logo.
- Adresse, téléphone et email.
- SIRET et numéro de TVA si applicable.
- Mentions légales et conditions de location.
- Frais de livraison.
- Grille des coefficients de durée (tarif dégressif), puis les produits à exclure de la dégressivité.
- Durée de validité et conditions par défaut des devis.
- Pied de page des devis et email de notification.

Aucune donnée juridique ou commerciale réelle ne doit être supposée ou laissée avec une valeur de démonstration.

### 7. Vérifications post-déploiement

- Vérifier l'inscription, la confirmation email et la récupération du mot de passe.
- Vérifier la connexion client et administrateur.
- Créer une catégorie et un produit de test.
- Vérifier l'upload et l'affichage des images.
- Effectuer une demande de devis de test.
- Vérifier la réception des notifications.
- Créer, envoyer, consulter et répondre à un devis de test.
- Vérifier la génération des PDF.
- Vérifier la création et les transitions d'une location.
- Vérifier les règles de disponibilité sur des périodes qui se chevauchent.
- Vérifier sitemap, robots, métadonnées et URLs canoniques.
- Valider les données structurées d'une fiche produit avec l'outil de test des résultats enrichis de Google.
- Lancer un audit depuis `/admin/seo` et vérifier la progression, les scores et les propositions.
- Vérifier que les fonctions Netlify planifiées disposent de `NEXT_PUBLIC_SITE_URL` et `CRON_SECRET`.

## 🛠️ Maintenance et exploitation

### Évolution de la base

1. Ajouter une nouvelle migration SQL dans `supabase/migrations/`.
2. Tester la migration sur Supabase local.
3. Adapter les fonctions, triggers, RPC et politiques RLS associées.
4. Régénérer les types TypeScript.
5. Adapter les schémas Zod et les accès de données.
6. Ajouter ou mettre à jour les tests unitaires et d'intégration.
7. Déployer la migration avant le code qui en dépend, selon la stratégie de livraison retenue.

### Emails et notifications

Les services d'envoi et leurs modèles sont regroupés dans `src/lib/email/` et `src/lib/services/notifications.ts`. Le journal `notification_log` permet de suivre les événements, destinataires, statuts et erreurs d'envoi.

Surveiller les échecs d'envoi et vérifier la configuration Resend ainsi que le domaine expéditeur.

### Fichiers et stockage

Les images de catalogue sont stockées dans le bucket `catalog`, les éléments de marque dans `branding`, et les médias CMS dans les espaces prévus par les migrations. Les règles de stockage sont définies côté Supabase : ne pas les remplacer par une simple validation d'interface.

### Données

- Sauvegarder la base avant les imports ou opérations destructrices.
- Ne pas exécuter `npm run db:reset` en production.
- Ne pas lancer les tests d'intégration sur une base de production.
- Contrôler les mouvements de stock et l'audit lors des opérations sensibles.
- Conserver les fichiers CSV sources des imports dans un espace adapté et sécurisé, pas nécessairement dans le dépôt applicatif.

## 🧩 Limites et évolutions

Le dépôt contient également des documents de réflexion et feuilles de route. Ils décrivent des pistes d'évolution et ne doivent pas être interprétés comme des fonctionnalités déjà livrées :

- `Roadmap ESIL-LOCATION — 50 nouvelles fonctionnalités.md` : feuille de route produit 2027.
- `Roadmap ESIL-LOCATION — CMS et personnalisation.md` : évolutions du CMS et du back-office.
- `docs/SEO_AGENT_IMPLEMENTATION_PLAN.md` : conception initiale de l'agent SEO.
- `docs/PLAN_ERIC_ASSISTANT_VOCAL.md` : conception de l'assistant vocal Eric (version 1 livrée, voir [Eric](#-eric-technicien-vocal)).
- `docs/PLAN_ERIC_QUESTIONS.md` : conception des questions de clarification de l'assistant des visiteurs (livrée, voir [Assistant écrit des visiteurs](#assistant-écrit-des-visiteurs)).
- `docs/SEO_AUDIT_2026-12.md` : audit SEO de décembre 2026.
- `docs/CAHIER_DES_CHARGES.md` : cahier des charges complet de l'application.

Limites connues :

- SEO : les propositions de réécriture ne concernent que les fiches produits (les catégories et pages CMS reçoivent des constats seulement). Les volumes de recherche des mots-clés ne sont pas mesurés : la longue traîne est déduite des faits du catalogue.
- Search Console : au plus 100 000 lignes importées par synchronisation.
- Icône : `company_settings.favicon_url` n'a pas encore d'écran d'administration.

À la date de cette documentation, le périmètre produit décrit ci-dessus correspond aux fonctionnalités repérées dans le code et les migrations du dépôt. Les évolutions possibles (paiement en ligne, automatisations supplémentaires, nouvelles intégrations ou modules métier) doivent être spécifiées, développées, testées et documentées avant d'être annoncées comme disponibles.

## 📄 Licence

Aucun fichier de licence n'est actuellement référencé à la racine du dépôt. Les conditions de réutilisation et de distribution du code restent donc à définir par le propriétaire du projet.

---

<p align="center">
  <strong>ESIL-LOCATION</strong><br />
  Gestion de location événementielle, du catalogue à la clôture opérationnelle.
</p>
