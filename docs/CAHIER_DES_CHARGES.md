# Cahier des charges — ESIL-LOCATION

| | |
| --- | --- |
| **Projet** | ESIL-LOCATION, plateforme de location de matériel événementiel |
| **Version du document** | 1.0 |
| **Date** | 2 décembre 2026 |
| **Statut** | Référence fonctionnelle et technique de l'application livrée |
| **Documents liés** | [`README.md`](../README.md), [`SEO_AGENT_IMPLEMENTATION_PLAN.md`](SEO_AGENT_IMPLEMENTATION_PLAN.md), [`PLAN_ERIC_ASSISTANT_VOCAL.md`](PLAN_ERIC_ASSISTANT_VOCAL.md), [`SEO_AUDIT_2026-12.md`](SEO_AUDIT_2026-12.md) |

> Ce cahier des charges décrit le besoin et les exigences auxquels répond l'application telle qu'elle existe dans le dépôt (code et migrations jusqu'à `20261202000037`). Les évolutions non livrées figurent à part, en section 12, et ne doivent pas être présentées comme disponibles.

---

## Sommaire

1. [Contexte et objectifs](#1-contexte-et-objectifs)
2. [Périmètre](#2-périmètre)
3. [Acteurs et rôles](#3-acteurs-et-rôles)
4. [Exigences fonctionnelles — site public](#4-exigences-fonctionnelles--site-public)
5. [Exigences fonctionnelles — espace client](#5-exigences-fonctionnelles--espace-client)
6. [Exigences fonctionnelles — processus commercial](#6-exigences-fonctionnelles--processus-commercial)
7. [Exigences fonctionnelles — administration](#7-exigences-fonctionnelles--administration)
8. [Règles de gestion](#8-règles-de-gestion)
9. [Données](#9-données)
10. [Exigences non fonctionnelles](#10-exigences-non-fonctionnelles)
11. [Contraintes techniques et d'exploitation](#11-contraintes-techniques-et-dexploitation)
12. [Hors périmètre et évolutions](#12-hors-périmètre-et-évolutions)
13. [Recette et critères d'acceptation](#13-recette-et-critères-dacceptation)
14. [Glossaire](#14-glossaire)

Convention : chaque exigence porte un identifiant (`EF-` fonctionnelle, `ENF-` non fonctionnelle, `RG-` règle de gestion) et une priorité (**M** = indispensable, **S** = importante, **C** = confort).

---

## 1. Contexte et objectifs

### 1.1 Contexte

ESIL-LOCATION loue du matériel événementiel (mobilier, tables et chaises, sonorisation, éclairage, chapiteaux, vaisselle, décoration) depuis un dépôt situé à Mantes-la-Ville. La vente se fait **sur devis** : le client exprime un besoin daté, l'équipe prépare une proposition commerciale, le client l'accepte ou la refuse, puis l'équipe confirme et exécute la location.

L'application regroupe dans un seul outil le catalogue, les demandes, les devis, les locations, le stock et les contenus du site. Un import CSV WooCommerce permet de reprendre un catalogue existant.

### 1.2 Objectifs

| # | Objectif | Indicateur de réussite |
| --- | --- | --- |
| O1 | Présenter le catalogue de façon claire et filtrable | Tout produit actif est trouvable par catégorie, recherche ou filtre |
| O2 | Recueillir des demandes de devis complètes dès le premier contact | Une demande contient période, quantités, lieu, mode de livraison, horaires et accès |
| O3 | Réduire le temps de production d'un devis | Devis prérempli depuis la demande, PDF et lien de réponse générés automatiquement |
| O4 | Éviter la surréservation du matériel | Disponibilité contrôlée par jour et verrouillée en base à la confirmation |
| O5 | Rendre l'équipe autonome sur le site | Pages, blog, FAQ, menus, médias et thème modifiables sans développeur |
| O6 | Améliorer la visibilité naturelle | Audits SEO réguliers, propositions validées par un humain, données Search Console |
| O7 | Assister l'administrateur | Assistant vocal Eric pour consulter les données et préparer des opérations |

---

## 2. Périmètre

### 2.1 Inclus

- Site public : accueil, catalogue, catégories, fiches produits, recherche, comparateur, panier, demande de devis, contact, blog, FAQ, pages légales.
- Authentification et espace client.
- Processus commercial : demande → devis → réponse en ligne → location.
- Back-office : catalogue, stock, demandes, devis, locations, clients, messages, CMS, navigation, médias, apparence, paramètres.
- Module SEO intelligent et synchronisation Google Search Console.
- Assistant vocal Eric (administrateurs uniquement).
- Notifications email transactionnelles.
- Import WooCommerce et outils d'exploitation (création d'administrateur, captures d'écran).

### 2.2 Exclus

- Paiement ou encaissement en ligne, acomptes, facturation comptable.
- Réservation ferme sans validation de l'équipe.
- Blocage du stock au stade de la demande.
- Application mobile native (le site est responsive).
- Gestion multi-dépôts et multi-sociétés.

---

## 3. Acteurs et rôles

| Acteur | Authentification | Droits principaux |
| --- | --- | --- |
| **Visiteur** | Aucune | Consulter le site, composer un panier, envoyer une demande de devis, écrire via le formulaire de contact |
| **Client** (`customer`) | Email + mot de passe, email confirmé | Tout ce que fait le visiteur, plus le suivi de ses demandes et devis et la gestion de son profil |
| **Destinataire d'un devis** | Lien contenant un jeton secret | Consulter un devis envoyé, l'accepter ou le refuser, télécharger le PDF |
| **Administrateur** (`admin`) | Email + mot de passe, rôle `admin` | Accès complet au back-office, à Eric et au module SEO |
| **Tâche planifiée** | Secret `CRON_SECRET` | Lancer l'audit SEO quotidien et la synchronisation Search Console |

Le rôle `admin` est attribué par la commande `npm run admin:create` ; aucune auto-promotion n'est possible depuis l'interface.

---

## 4. Exigences fonctionnelles — site public

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-PUB-01 | La page d'accueil est composée de blocs CMS publiés ; un contenu de secours s'affiche si aucune page d'accueil n'est publiée. | M |
| EF-PUB-02 | Le catalogue liste les produits actifs, 12 par page, avec pagination. | M |
| EF-PUB-03 | Les catégories sont hiérarchiques (3 niveaux au plus) et disposent d'une page dédiée. | M |
| EF-PUB-04 | Le catalogue se filtre par recherche texte, catégorie, prix journalier minimum et maximum, et par les caractéristiques configurées ; tri par pertinence ou par prix. | M |
| EF-PUB-05 | Une recherche instantanée propose des suggestions pendant la saisie (`/api/recherche`). | S |
| EF-PUB-06 | La fiche produit affiche galerie, description, caractéristiques, prix journalier, produits similaires et un calendrier de choix de période (dates passées désactivées). | M |
| EF-PUB-07 | La fiche produit vérifie la disponibilité sur la période choisie et affiche l'estimation : prix plein, économie de tarif dégressif, total. | M |
| EF-PUB-08 | Un composeur de pack réunit le produit et des produits complémentaires, contrôle leur disponibilité sur la même période et permet de tout ajouter au panier ; aucune remise de pack n'est inventée. | S |
| EF-PUB-09 | Le panier conserve produits, quantités, période et mode (livraison ou retrait au dépôt) dans le navigateur, et revérifie prix et disponibilités auprès du serveur. | M |
| EF-PUB-10 | Le comparateur affiche côte à côte une sélection limitée de produits. | C |
| EF-PUB-11 | La demande de devis se fait en 4 étapes : panier et dates, coordonnées, événement, récapitulatif. | M |
| EF-PUB-12 | L'étape Événement recueille le type et l'adresse de l'événement, l'adresse de livraison si différente, les heures de livraison et de reprise, les informations d'accès (étage, ascenseur, escaliers, porte large…) et un commentaire. En cas de retrait au dépôt, l'adresse de livraison et l'accès ne sont pas demandés. | M |
| EF-PUB-13 | Une page de confirmation s'affiche après l'envoi ; l'équipe et le demandeur reçoivent un email. | M |
| EF-PUB-14 | Le formulaire de contact enregistre le message dans l'administration. | M |
| EF-PUB-15 | Les pages CMS, articles de blog (avec catégories), FAQ, témoignages, mentions légales et conditions générales sont publiés depuis le CMS. | M |
| EF-PUB-16 | Les menus principal et de pied de page sont administrables. | S |
| EF-PUB-17 | Un bouton de contact flottant affiche les moyens et horaires de contact configurés. | C |
| EF-PUB-18 | Un administrateur peut prévisualiser une page non publiée (`/apercu/[id]`). | S |
| EF-PUB-19 | L'icône du site (onglet, favoris, écran d'accueil iOS) est le logo rond « ESIL LOCATION » (`public/icon.svg`, décliné en `favicon.ico` et `apple-touch-icon.png`) ; une URL configurée en base (`company_settings.favicon_url`) peut la remplacer. | C |

---

## 5. Exigences fonctionnelles — espace client

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-CLI-01 | Inscription, connexion, confirmation d'email, mot de passe oublié et réinitialisation. | M |
| EF-CLI-02 | Les pages `/compte/*` ne sont accessibles qu'au client connecté. | M |
| EF-CLI-03 | Le tableau de bord résume demandes, devis à traiter et locations confirmées. | S |
| EF-CLI-04 | Le client consulte l'historique et le détail de ses demandes, et ses devis. | M |
| EF-CLI-05 | Le client met à jour son profil. | S |
| EF-CLI-06 | Une demande envoyée sans compte est rattachée au compte créé ensuite avec la même adresse email, une fois celle-ci confirmée. | S |

---

## 6. Exigences fonctionnelles — processus commercial

### 6.1 Demandes

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-COM-01 | Chaque demande reçoit un numéro `DEM-AAAA-000001`. | M |
| EF-COM-02 | Les prix, l'état actif des produits et les jours facturés sont relus ou recalculés en base à l'enregistrement : le navigateur n'envoie que des identifiants et des quantités. | M |
| EF-COM-03 | L'administrateur fait évoluer le statut d'une demande et y ajoute des notes internes. | M |

### 6.2 Devis

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-COM-10 | Un devis (`DEV-AAAA-000001`) est créé en brouillon, prérempli depuis la demande : lignes, période, frais de livraison (à zéro en cas de retrait). | M |
| EF-COM-11 | En brouillon, l'administrateur édite les lignes (produits ou lignes libres), quantités, prix, jours, frais de livraison, frais complémentaires, remise, conditions et notes. | M |
| EF-COM-12 | Les sous-totaux et le total sont recalculés en base. | M |
| EF-COM-13 | L'envoi génère un lien public à jeton secret et un email au client. | M |
| EF-COM-14 | Le client accepte ou refuse en ligne un devis envoyé et encore valide. | M |
| EF-COM-15 | Le PDF du devis est téléchargeable côté administration et côté client ; la colonne des jours indique les jours facturés, par exemple `7 (3,5)`. | M |
| EF-COM-16 | Un devis envoyé, accepté ou annulé peut repasser en brouillon pour être corrigé et renvoyé, tant qu'aucune location active n'en découle. | S |
| EF-COM-17 | Seul un devis en brouillon peut être supprimé individuellement. | M |

### 6.3 Locations

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-COM-20 | L'équipe confirme manuellement la location (`LOC-AAAA-000001`) après acceptation du devis ; la confirmation revérifie le stock dans la transaction. | M |
| EF-COM-21 | Cycle de vie : Confirmée → En préparation → Livrée → Retournée → Clôturée ; l'annulation est possible depuis Confirmée et En préparation. | M |
| EF-COM-22 | Les sorties et retours de matériel génèrent des mouvements de stock. | M |
| EF-COM-23 | Un devis donne lieu à une location au plus. | M |

### 6.4 Notifications

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-COM-30 | Emails transactionnels : confirmation de demande, devis envoyé, devis accepté, devis refusé, location confirmée, plus les notifications de l'équipe. | M |
| EF-COM-31 | L'objet, l'introduction et la conclusion de ces emails sont modifiables dans l'administration. | S |
| EF-COM-32 | Chaque envoi est journalisé (`pending`, `sent`, `failed`, `skipped`). Sans clé Resend, l'envoi est marqué `skipped`. | M |

---

## 7. Exigences fonctionnelles — administration

### 7.1 Tableau de bord et opérations

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-ADM-01 | Le tableau de bord affiche les indicateurs clés et les éléments en attente d'action. | M |
| EF-ADM-02 | Les listes Demandes, Devis et Locations donnent accès au détail et au suivi des statuts. | M |
| EF-ADM-03 | Un bouton « Tout vider » supprime toutes les demandes, tous les devis et toutes les locations en une transaction, après saisie du mot `SUPPRIMER`, revérifié côté serveur. | C |
| EF-ADM-04 | La fiche client affiche les informations et l'historique du client. | S |
| EF-ADM-05 | Les messages de contact se lisent, se marquent comme lus et se suppriment. | M |

### 7.2 Catalogue et stock

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-ADM-10 | Gestion des produits : nom, slug, catégorie, descriptions, caractéristiques, prix journalier, stock, photos, mise en avant, activation, tarif dégressif activable, champs SEO. | M |
| EF-ADM-11 | Gestion des catégories : hiérarchie (3 niveaux), ordre, visibilité, description, image, champs SEO. | M |
| EF-ADM-12 | Actions groupées sur les produits (200 au plus) : changer de catégorie, activer ou désactiver, mettre en avant, ajuster le prix (en %, en € ou prix fixe, arrondi au centime, jamais négatif), supprimer. | S |
| EF-ADM-13 | Actions groupées sur les catégories : changer de parent, afficher ou masquer, supprimer en choisissant une catégorie de destination pour les produits. | S |
| EF-ADM-14 | Un produit déjà loué n'est jamais supprimé : il est désactivé pour conserver l'historique. | M |
| EF-ADM-15 | Le stock évolue par mouvements (initial, ajustement, sortie, retour) consultables dans l'historique. | M |
| EF-ADM-16 | Import CSV WooCommerce avec prévisualisation sans écriture, import sans images ou avec images. | S |

### 7.3 CMS et apparence

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-ADM-20 | Pages et articles par blocs structurés, avec brouillon, publication et historique des publications. | M |
| EF-ADM-21 | Le site public lit uniquement les versions publiées. | M |
| EF-ADM-22 | Génération de blocs par IA (OpenRouter), avec modèle configurable ; le résultat est relu avant publication. | C |
| EF-ADM-23 | Médiathèque d'images et de vidéos MP4 (fonds de bandeau, 50 Mo maximum) avec suivi des usages. | S |
| EF-ADM-24 | Gestion de la FAQ, des témoignages, des catégories de blog et des menus. | M |
| EF-ADM-25 | Thème : couleurs, rayon, paire de polices ; contrastes WCAG vérifiés avant enregistrement. | S |
| EF-ADM-26 | Paramètres : identité, coordonnées, informations légales, conditions de devis, livraison, grille de tarif dégressif, destinataires des notifications, annonce, contact flottant. | M |

### 7.4 SEO intelligent

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-SEO-01 | Audits des fiches produits, pages de catégories et pages ou articles CMS, lancés à la main (exécution en arrière-plan) ou chaque jour à 8 h (heure de Paris). | S |
| EF-SEO-02 | Contrôles : mots-clés (absence, longue traîne, cannibalisation), titre, meta description, contenu, images ; score sur 100. | S |
| EF-SEO-03 | Mots-clés déduits uniquement des faits du catalogue ; tout terme proposé par l'IA et absent de la fiche est rejeté. | M |
| EF-SEO-04 | Propositions de réécriture (fiches produits) affichées avec aperçu Google, longueur, confiance et justification ; rien n'est appliqué sans validation. | M |
| EF-SEO-05 | Une proposition devient invalide si la fiche a changé depuis l'audit (empreinte SHA-256). | M |
| EF-SEO-06 | Budget IA mensuel en euros, avec réservation du coût maximal avant chaque appel ; modèles gratuits gérés sans décompte ; mode déterministe sans clé. | S |
| EF-SEO-07 | Synchronisation Google Search Console en lecture seule (clics, impressions, CTR, position par date, page, requête et appareil). | C |
| EF-SEO-08 | Réinitialisation du module (historique, scores, propositions) avec confirmation, sans toucher aux métadonnées appliquées ni au suivi du budget. | C |

### 7.5 Eric, technicien vocal

| ID | Exigence | Prio. |
| --- | --- | --- |
| EF-ERIC-01 | Conversation vocale en temps réel (Gemini Live), réservée aux administrateurs, interruptible à tout moment. | S |
| EF-ERIC-02 | Le navigateur ne reçoit qu'un jeton éphémère à usage unique dont le modèle, la voix, les consignes et les outils sont verrouillés. | M |
| EF-ERIC-03 | Outils de consultation : catalogue (recherche hybride vectorielle et texte, liste complète, fiche, disponibilité), navigation sur le site, tableau de bord, SEO, demandes, devis, locations, stock, CMS, activité. | S |
| EF-ERIC-04 | Les opérations (préparer un devis brouillon, proposer la confirmation d'une location) créent une proposition qu'un administrateur doit confirmer explicitement ; elle expire au bout de 15 minutes. | M |
| EF-ERIC-05 | Réglages : activation, affichage sur le site, modèle, voix, langue, consignes, durée maximale, sessions par jour, budget mensuel, outils autorisés, modèle d'embeddings. | S |
| EF-ERIC-06 | Ni audio ni transcription n'est conservé ; seul un journal de session (durée, page, outils, coût) est enregistré. | M |
| EF-ERIC-07 | La session vocale survit à la navigation interne entre site public et administration. | S |

---

## 8. Règles de gestion

| ID | Règle |
| --- | --- |
| RG-01 | Les montants sont stockés en centimes entiers. |
| RG-02 | Les dates de début et de fin sont incluses ; une période dure 366 jours au plus. |
| RG-03 | Total d'une ligne = quantité × prix journalier × jours facturés, arrondi au centime. |
| RG-04 | Total du devis = sous-total + livraison + frais complémentaires − remise, jamais négatif. |
| RG-05 | Tarif dégressif : une grille de coefficients (`company_settings.duration_coefficients`) donne les jours facturés pour *n* jours (par défaut 1 ; 1,5 ; 2 ; 2,5 ; 3 ; 3,25 ; 3,5). La grille commence à 1 et chaque jour ajoute plus de 0 et au plus 1 jour facturé. Au-delà de la grille, le dernier écart s'applique. |
| RG-06 | Chaque produit peut être exclu du tarif dégressif. Un devis déjà envoyé garde les jours facturés enregistrés, même si la grille change. |
| RG-07 | La même règle de calcul existe en TypeScript (`src/lib/pricing.ts`) et en SQL (`private.billed_days`). |
| RG-08 | En cas de retrait au dépôt, les frais de livraison du devis prérempli valent zéro et aucune adresse de livraison n'est enregistrée. |
| RG-09 | La disponibilité se calcule jour par jour (pic d'unités engagées), pas sur le total de la période. |
| RG-10 | Une demande de devis ne réserve pas de stock ; seules les locations à statut opérationnel engagent le stock. |
| RG-11 | La confirmation d'une location verrouille les lignes produits concernées (`FOR UPDATE`) pour éviter la surréservation concurrente. |
| RG-12 | Un devis brouillon, refusé, annulé ou expiré ne peut pas être accepté via le lien public. |
| RG-13 | Le retour en brouillon d'un devis supprime une éventuelle location annulée liée et repasse la demande « en cours d'étude ». |
| RG-14 | Un déplacement de catégorie est refusé s'il dépasse 3 niveaux ou crée un cycle. |
| RG-15 | La suppression d'une catégorie contenant des produits exige une catégorie de destination. |
| RG-16 | Numérotation par séquences PostgreSQL : `DEM-`, `DEV-`, `LOC-` suivis de l'année et d'un compteur sur 6 chiffres. |

### Statuts

| Objet | Statuts |
| --- | --- |
| Demande | `pending`, `in_review`, `quoted`, `accepted`, `declined`, `rejected`, `confirmed`, `cancelled` |
| Devis | `draft`, `sent`, `accepted`, `refused`, `cancelled` |
| Location | `confirmed`, `preparing`, `delivered`, `returned`, `closed`, `cancelled` |
| Mouvement de stock | `initial`, `adjustment`, `rental_out`, `rental_return` |
| Notification | `pending`, `sent`, `failed`, `skipped` |

---

## 9. Données

| Domaine | Tables principales |
| --- | --- |
| Utilisateurs | `profiles` (rôle `customer` ou `admin`) |
| Catalogue | `categories`, `products`, `product_images`, `stock_movements`, embeddings produits |
| Commercial | `quote_requests`, `quote_items`, `quote_request_notes`, `quotes`, `quote_items_pricing`, `rentals`, `rental_items` |
| Contenus | `pages`, `page_versions`, `blog_categories`, `media`, `faq_items`, `testimonials`, `menus` |
| Paramètres | `company_settings` (dont thème, grille de durée, modèle IA du CMS), `email_templates` |
| SEO | `seo_settings`, `seo_runs`, `seo_page_audits`, `seo_proposals`, `seo_agent_events`, `seo_ai_usage`, `seo_search_console_daily` |
| Eric | `eric_settings`, `eric_sessions`, `eric_action_requests` |
| Traçabilité | `audit_log`, `notification_log`, `contact_messages` |

Exigences :

- Le schéma évolue uniquement par migrations versionnées dans `supabase/migrations/` ; une migration déjà appliquée n'est jamais modifiée.
- Les types TypeScript sont générés depuis la base (`npm run db:types`).
- Les fichiers (images, vidéos) sont stockés dans Supabase Storage, avec types MIME et tailles contrôlés.

---

## 10. Exigences non fonctionnelles

### 10.1 Sécurité

| ID | Exigence | Prio. |
| --- | --- | --- |
| ENF-SEC-01 | Row Level Security activée sur toutes les tables exposées ; chaque client ne voit que ses données. | M |
| ENF-SEC-02 | Les opérations sensibles passent par des fonctions RPC transactionnelles qui revérifient le rôle. | M |
| ENF-SEC-03 | Aucune clé secrète (`SUPABASE_SECRET_KEY`, `OPENROUTER_API_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, clé Search Console) n'est exposée au navigateur. | M |
| ENF-SEC-04 | Toutes les entrées sont validées côté serveur (schémas Zod) ; le HTML riche est assaini. | M |
| ENF-SEC-05 | Les fichiers envoyés sont contrôlés (type, taille). | M |
| ENF-SEC-06 | Les redirections après connexion sont limitées aux chemins internes. | M |
| ENF-SEC-07 | Les actions destructrices de masse exigent une confirmation saisie, revérifiée côté serveur. | M |
| ENF-SEC-08 | Les actions d'administration sont journalisées (`audit_log`). | S |

### 10.2 Performance

| ID | Exigence | Prio. |
| --- | --- | --- |
| ENF-PERF-01 | Rendu serveur (React Server Components) pour les pages publiques ; seule la paire de polices par défaut est préchargée. | S |
| ENF-PERF-02 | Images optimisées via `next/image`. | S |
| ENF-PERF-03 | Les traitements longs (audits SEO, indexation vectorielle) s'exécutent en arrière-plan, sans bloquer l'interface. | S |

### 10.3 Accessibilité et ergonomie

| ID | Exigence | Prio. |
| --- | --- | --- |
| ENF-UX-01 | Interface responsive : mobile, tablette, ordinateur (y compris l'administration). | M |
| ENF-UX-02 | Contrastes conformes WCAG (4,5:1 pour le texte), contrôlés à l'enregistrement du thème. | M |
| ENF-UX-03 | Les animations restent légères et respectent `prefers-reduced-motion`. | S |
| ENF-UX-04 | Composants accessibles (Radix UI) : navigation clavier, libellés, focus visibles. | M |
| ENF-UX-05 | Interface et contenus en français. | M |

### 10.4 SEO technique

| ID | Exigence | Prio. |
| --- | --- | --- |
| ENF-SEO-01 | Métadonnées, URL canoniques, Open Graph, `sitemap.xml` et `robots.txt` générés. | M |
| ENF-SEO-02 | Données structurées `LocalBusiness`, `WebSite`, `Product` et `BreadcrumbList`. | S |
| ENF-SEO-03 | Pages de recherche, de tri et de filtres en `noindex, follow` ; titre et canonique propres à chaque page de pagination. | S |

### 10.5 Qualité et maintenabilité

| ID | Exigence | Prio. |
| --- | --- | --- |
| ENF-QUA-01 | TypeScript strict ; `npm run typecheck` sans erreur. | M |
| ENF-QUA-02 | `npm run lint` sans erreur. | M |
| ENF-QUA-03 | Tests unitaires Vitest sur les règles critiques (tarification, validation, actions groupées, SEO…) ; tests d'intégration contre une base Supabase locale. | M |
| ENF-QUA-04 | `npm run build` réussi avant toute livraison. | M |

### 10.6 Confidentialité (RGPD)

- Données personnelles limitées au nécessaire (coordonnées, adresse de l'événement).
- Aucun enregistrement audio ni transcription pour Eric.
- Pages Mentions légales et Conditions générales administrables.
- Emails d'authentification envoyés par Supabase Auth, emails métier par Resend.

---

## 11. Contraintes techniques et d'exploitation

| Domaine | Choix imposé |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| Styles | Tailwind CSS 4, composants shadcn/ui sur Radix UI, icônes Lucide |
| Formulaires | React Hook Form + Zod |
| Données | Supabase : PostgreSQL, Auth, Storage, RLS, pgvector |
| Emails | Resend |
| PDF | pdf-lib |
| IA | OpenRouter (SEO, blocs CMS, embeddings), Google Gemini Live (Eric) |
| Hébergement | Netlify (site et fonctions planifiées pour l'audit quotidien) |
| Tests | Vitest |

Exploitation :

- Variables d'environnement documentées dans `.env.example` et dans le README.
- Premier administrateur créé avec `npm run admin:create -- <email>`.
- Modèles d'emails Supabase Auth dans `supabase/templates/`.
- Avant toute mise en production : migrations appliquées, URL du site, expéditeur Resend vérifié, `CRON_SECRET` défini, paramètres de l'entreprise remplis.
- Aucune dépendance ajoutée sans nécessité ; architecture et identité visuelle existantes conservées.

---

## 12. Hors périmètre et évolutions

Les pistes suivantes ne sont **pas livrées**. Les feuilles de route à la racine du dépôt (`Roadmap ESIL-LOCATION — 50 nouvelles fonctionnalités.md`, `Roadmap ESIL-LOCATION — CMS et personnalisation.md`) en détaillent d'autres.

- Paiement en ligne, acomptes et cautions.
- Facturation et export comptable.
- Écran d'administration pour l'icône du site (`company_settings.favicon_url`).
- Propositions SEO de réécriture pour les catégories et les pages CMS (aujourd'hui : constats seulement).
- Volumes de recherche des mots-clés.
- Actions supplémentaires pour Eric (envoi de devis, modification de stock ou de CMS).

Toute évolution doit être spécifiée, développée, testée et documentée avant d'être annoncée.

---

## 13. Recette et critères d'acceptation

### 13.1 Vérifications automatiques

```bash
npm run lint
npm run typecheck
npm test
npm run test:integration   # avec Supabase local démarré
npm run build
```

Les cinq commandes doivent réussir.

### 13.2 Scénarios de recette

| # | Scénario | Résultat attendu |
| --- | --- | --- |
| R01 | Un visiteur filtre le catalogue par catégorie et prix | Seuls les produits actifs correspondants s'affichent, 12 par page |
| R02 | Choix d'une période de 7 jours sur une fiche avec tarif dégressif (grille par défaut) | 3,5 jours facturés, remise de 50 % affichée |
| R03 | Choix d'une période où le stock est épuisé un seul jour | La fiche signale l'indisponibilité |
| R04 | Envoi d'une demande en retrait au dépôt | Adresse de livraison et accès non demandés ; numéro `DEM-` attribué ; emails journalisés |
| R05 | L'administrateur crée un devis depuis cette demande | Lignes et période préremplies, livraison à 0 € |
| R06 | Envoi du devis, puis acceptation via le lien | Statut `accepted`, notification à l'équipe |
| R07 | Tentative d'acceptation d'un devis expiré | Refus avec message explicite |
| R08 | Confirmation de la location, puis préparation, livraison, retour, clôture | Statuts successifs corrects, mouvements de stock créés |
| R09 | Deux confirmations concurrentes sur le dernier exemplaire | Une seule réussit |
| R10 | Retour en brouillon d'un devis accepté sans location | Devis éditable et renvoyable |
| R11 | Un client tente d'ouvrir la demande d'un autre client | Accès refusé (RLS) |
| R12 | Un client tente d'ouvrir `/admin` | Accès refusé, aucune donnée exposée |
| R13 | Ajustement de +10 % du prix sur 3 produits sélectionnés | Prix arrondis au centime, jamais négatifs |
| R14 | Déplacement d'une catégorie sous sa propre sous-catégorie | Refusé |
| R15 | Enregistrement d'un thème au contraste insuffisant | Refusé avec le contrôle en échec indiqué |
| R16 | Audit SEO sans clé OpenRouter | Audit terminé en mode déterministe |
| R17 | Validation d'une proposition SEO après modification de la fiche | Proposition invalidée |
| R18 | Eric prépare un devis brouillon | Proposition en attente ; rien n'est créé avant la confirmation ; expiration après 15 min |
| R19 | « Tout vider » avec un mot de confirmation erroné | Rien n'est supprimé |
| R20 | Affichage de l'onglet du navigateur et ajout à l'écran d'accueil iOS | Logo rond « ESIL LOCATION » net à toutes les tailles |
| R21 | Navigation sur mobile (375 px) dans le site et l'administration | Aucun débordement horizontal, actions accessibles |

---

## 14. Glossaire

| Terme | Définition |
| --- | --- |
| **Demande de devis** | Expression d'un besoin par le visiteur ou le client ; ne réserve pas de matériel. |
| **Devis** | Proposition commerciale chiffrée, envoyée par l'équipe et acceptable en ligne. |
| **Location** | Engagement opérationnel créé par l'équipe après acceptation ; engage le stock. |
| **Jours facturés** | Nombre de jours payés après application du tarif dégressif. |
| **Tarif dégressif** | Baisse du prix par jour quand la durée augmente, selon la grille de coefficients. |
| **Retrait au dépôt** | Le client vient chercher et rapporter le matériel à Mantes-la-Ville. |
| **RLS** | Row Level Security : règles PostgreSQL qui filtrent les lignes visibles par chaque utilisateur. |
| **RPC** | Fonction PostgreSQL appelée par l'application pour une opération transactionnelle. |
| **CMS** | Gestion de contenus : pages, articles, blocs, médias, menus. |
| **Embedding** | Représentation vectorielle d'un produit, utilisée par la recherche sémantique d'Eric. |
| **Eric** | Assistant vocal des administrateurs, basé sur Gemini Live. |
