# Roadmap ESIL-LOCATION — 50 nouvelles fonctionnalités

Nov 30, 2026 · @Maysson — mise à jour le 1er décembre 2026

La plateforme actuelle couvre déjà le catalogue, le panier, les devis, l'espace client, l'administration et le SEO intelligent. Cette roadmap ajoute 50 fonctionnalités en 4 phases sur 12 mois : encaisser et sécuriser d'abord, vendre plus ensuite, puis industrialiser la logistique et enfin piloter la croissance. Un chantier transversal « IA et référencement » (n° 51 à 60) complète ces phases.

## Déjà livré — décembre 2026

| Livraison | Contenu |
| --- | --- |
| SEO intelligent | Audit des fiches en arrière-plan (manuel ou quotidien), score sur 100, constats, propositions à valider, aperçu Google, réinitialisation avec confirmation |
| Mots-clés et longue traîne | Mot-clé principal et mots-clés secondaires par fiche, recherche de longue traîne fondée sur le catalogue, détection de cannibalisation et de titres en double |
| Agent IA OpenRouter | Titres, descriptions et mots-clés générés selon une méthode SEO, garde-fou contre les mots-clés inventés, budget mensuel, modèles gratuits sans décompte |
| SEO technique | Données structurées entreprise, site, produit et fil d'Ariane ; recherche et filtres en noindex ; pagination avec titre et URL canonique propres |
| Eric, technicien vocal (v1) | Bouton flottant admin sur le site et le back-office, voix bidirectionnelle Gemini Live, 6 outils en lecture seule, réglages, budget et historique dans `/admin/eric` |

## Vue d'ensemble

&#91;embedded content: roadmap 2027 · 4 phases, 4 jalons\]

Chaque phase dure 3 mois et ne démarre qu'une fois le jalon précédent atteint ; l'effort de chaque fonctionnalité se règle dans la colonne Effort des tableaux.

## Phase 1 — Consolider et encaisser (janvier–mars 2027)

Objectif : encaisser un acompte dès l'acceptation du devis et rendre l'exploitation fiable en production. Critère de sortie : premier acompte encaissé en ligne et zéro relance oubliée sur un mois.

| N° | Fonctionnalité | Valeur pour l'activité | Effort |
| --- | --- | --- | --- |
| 1 | Acompte en ligne (Stripe) à l'acceptation du devis | Sécurise la réservation, réduit les annulations | L — plus de 3 semaines |
| 2 | Signature électronique du devis | Valeur contractuelle de l'acceptation | M — 1 à 3 semaines |
| 3 | Factures PDF numérotées générées depuis la location | Fin de la facturation manuelle | M — 1 à 3 semaines |
| 4 | Relances automatiques (devis qui expire, demande sans réponse) | Plus de devis convertis, moins d'oublis | S — moins d'1 semaine |
| 5 | Calendrier de disponibilité par produit côté client | Le client voit les dates libres avant de demander | M — 1 à 3 semaines |
| 6 | Planning admin des départs et retours (vue calendrier) | Vision immédiate de la semaine à préparer | M — 1 à 3 semaines |
| 7 | Connexion avec Google et Apple | Inscription en un clic | S — moins d'1 semaine |
| 8 | Limitation de débit par adresse IP | Protège les formulaires et les emails contre les abus | S — moins d'1 semaine |
| 9 | Supervision : alertes d'erreurs et sauvegardes vérifiées | Incidents détectés avant les clients | S — moins d'1 semaine |
| 10 | Journal des emails dans l'admin avec renvoi manuel | Savoir si le client a bien reçu son devis | S — moins d'1 semaine |
| 11 | Export CSV des demandes, devis et locations | Suivi dans un tableur, partage comptable | S — moins d'1 semaine |
| 12 | Duplication d'un devis ou d'une demande | Devis récurrents faits en quelques secondes | S — moins d'1 semaine |

## Phase 2 — Vendre plus (avril–juin 2027)

Objectif : augmenter le panier moyen et le trafic avant la saison des mariages. Critère de sortie : panier moyen en hausse de 15 % et premiers clients venus du blog.

| N° | Fonctionnalité | Valeur pour l'activité | Effort |
| --- | --- | --- | --- |
| 13 | Packs prêts à louer (ex. « Mariage 100 invités ») à prix groupé | Commande complète en un clic, panier plus élevé | L — plus de 3 semaines |
| 14 | Produits complémentaires suggérés (nappes avec les tables, micros avec la sono) | Ventes additionnelles automatiques | M — 1 à 3 semaines |
| 15 | Tarifs dégressifs selon la durée (forfait week-end, remise dès 3 jours) | Locations plus longues | M — 1 à 3 semaines |
| 16 | Grilles tarifaires professionnelles par client | Fidélise traiteurs, agences et wedding planners | M — 1 à 3 semaines |
| 17 | Codes promo | Campagnes saisonnières mesurables | S — moins d'1 semaine |
| 18 | Frais de livraison calculés selon la zone ou la distance | Devis plus rapides et plus justes | M — 1 à 3 semaines |
| 19 | Créneaux de livraison et de retour choisis par le client | Moins d'allers-retours téléphoniques | M — 1 à 3 semaines |
| 20 | Caution indiquée sur le devis et suivie jusqu'à restitution | Couvre la casse, rassure les deux parties | S — moins d'1 semaine |
| 21 | Paniers sauvegardés et partageables (lien à envoyer) | Les couples et équipes décident à plusieurs | S — moins d'1 semaine |
| 22 | Avis clients vérifiés, demandés après chaque location clôturée | Preuve sociale authentique sur les fiches produits | M — 1 à 3 semaines |
| 23 | Galerie de réalisations (événements équipés) | Inspire et montre le matériel en situation | S — moins d'1 semaine |
| 24 | Blog et guides pratiques optimisés pour le référencement (ciblant la longue traîne détectée par le module SEO) | Trafic gratuit et régulier | S — moins d'1 semaine |
| 25 | Calculateur « combien de tables et chaises pour X invités » | Transforme une question en panier | S — moins d'1 semaine |

## Phase 3 — Industrialiser la logistique (juillet–septembre 2027)

Objectif : préparer, livrer et récupérer le matériel sans perte ni ressaisie. Critère de sortie : chaque sortie et chaque retour scannés, état des lieux photo sur 100 % des locations.

| N° | Fonctionnalité | Valeur pour l'activité | Effort |
| --- | --- | --- | --- |
| 26 | Application mobile livreurs : tournée du jour, bon de livraison, signature à la remise | Preuve de livraison, fin du papier | L — plus de 3 semaines |
| 27 | État des lieux photo au départ et au retour | Litiges tranchés sur preuve | M — 1 à 3 semaines |
| 28 | Déclaration de casse ou de perte et facturation des dommages | Récupère le coût du matériel abîmé | M — 1 à 3 semaines |
| 29 | Immobilisation pour maintenance ou nettoyage (unités indisponibles) | Disponibilités exactes, pas de matériel sale livré | M — 1 à 3 semaines |
| 30 | Suivi par article : numéro de série et QR code | Sait où est chaque pièce, historique d'usure | L — plus de 3 semaines |
| 31 | Plusieurs dépôts ou entrepôts | Prépare l'ouverture d'un second site | L — plus de 3 semaines |
| 32 | Optimisation des tournées de livraison | Moins de kilomètres et d'heures de route | L — plus de 3 semaines |
| 33 | Rôles d'équipe détaillés (préparateur, commercial, comptable) | Chacun ne voit que ce qui le concerne | M — 1 à 3 semaines |
| 34 | Fiche de préparation imprimable par location | Préparation plus rapide et sans oubli | S — moins d'1 semaine |
| 35 | Alertes de stock tendu et aide au réapprovisionnement | Achète le bon matériel avant la haute saison | M — 1 à 3 semaines |
| 36 | Sous-location auprès de confrères en cas de rupture | Ne refuse plus une demande faute de stock | L — plus de 3 semaines |
| 37 | Planification des montages et des techniciens | Installation chiffrée et organisée | M — 1 à 3 semaines |
| 38 | Synchronisation des livraisons avec Google Agenda ou Outlook | L'équipe consulte son planning sur téléphone | S — moins d'1 semaine |

## Phase 4 — Piloter et grandir (octobre–décembre 2027)

Objectif : décider sur des chiffres et ouvrir de nouveaux canaux de vente. Critère de sortie : chiffre d'affaires, taux de conversion et taux d'occupation suivis chaque mois dans l'admin.

| N° | Fonctionnalité | Valeur pour l'activité | Effort |
| --- | --- | --- | --- |
| 39 | Tableau de bord financier : chiffre d'affaires, conversion des devis, panier moyen | Pilotage mensuel sans tableur | M — 1 à 3 semaines |
| 40 | Taux d'occupation par produit et prévision de la demande | Sait quoi acheter, revendre ou mettre en avant | L — plus de 3 semaines |
| 41 | Export comptable (FEC ou logiciel de comptabilité) | Clôture comptable sans ressaisie | M — 1 à 3 semaines |
| 42 | CRM léger : historique des échanges, relances, étiquettes clients | Suivi commercial des clients professionnels | M — 1 à 3 semaines |
| 43 | Comptes entreprise multi-utilisateurs et bons de commande | Ouvre les grands comptes et les collectivités | M — 1 à 3 semaines |
| 44 | Site en français et en anglais | Clientèle internationale et événements d'entreprise | M — 1 à 3 semaines |
| 45 | Assistant IA qui propose une sélection à partir du type d'événement | Devis plus complets, moins d'allers-retours | L — plus de 3 semaines |
| 46 | Notifications SMS ou WhatsApp (livraison, retour, devis) | Messages lus à coup sûr le jour J | S — moins d'1 semaine |
| 47 | Programme de fidélité pour clients réguliers | Fait revenir les professionnels | M — 1 à 3 semaines |
| 48 | Annuaire de prestataires partenaires (traiteurs, DJ, fleuristes) | Nouvelle source d'apports d'affaires | L — plus de 3 semaines |
| 49 | API et widget de réservation pour wedding planners et agences | Vend via les sites des partenaires | L — plus de 3 semaines |
| 50 | Application mobile client (installable sur téléphone) | Suivi des devis et notifications en mobilité | L — plus de 3 semaines |

## Chantier transversal — IA et référencement (en continu, 2027)

Objectif : faire du référencement naturel le premier canal d'acquisition et outiller l'équipe avec des assistants IA. Critère de sortie : 100 % des fiches au-dessus de 80/100 et suivi mensuel des clics Google dans l'admin.

| N° | Fonctionnalité | Valeur pour l'activité | Effort |
| --- | --- | --- | --- |
| 51 | ✅ *Version 1 livrée le 1er décembre 2026.* **Eric, technicien vocal** : bouton flottant réservé aux administrateurs (site et back-office), conversation vocale bidirectionnelle Gemini Live, réglages dans l'administration — voir `docs/PLAN_ERIC_ASSISTANT_VOCAL.md` | Aide immédiate à la manipulation de l'admin et au diagnostic, mains libres | L — plus de 3 semaines |
| 52 | Audit SEO des pages catégories, pages CMS et articles de blog | Couvre tout le site, pas seulement les fiches | M — 1 à 3 semaines |
| 53 | Connexion Google Search Console : positions, clics, impressions par page et par requête | Priorise sur des données réelles | M — 1 à 3 semaines |
| 54 | Volumes de recherche des mots-clés (API d'outil SEO) | Choisit les mots-clés qui apportent du trafic | M — 1 à 3 semaines |
| 55 | Suggestions de maillage interne (produits liés, catégories, articles) | Diffuse l'autorité vers les pages qui comptent | M — 1 à 3 semaines |
| 56 | Textes alternatifs d'images proposés par l'IA (vision) | Visibilité dans Google Images, accessibilité | S — moins d'1 semaine |
| 57 | Réécriture assistée des descriptions courtes (< 80 mots) | Contenu plus riche sans y passer des heures | M — 1 à 3 semaines |
| 58 | Pages locales « location de matériel à <ville> » générées depuis les zones desservies | Capte la recherche locale | M — 1 à 3 semaines |
| 59 | Validation groupée des propositions SEO et historique des changements appliqués avec retour arrière | Traite 50 propositions en quelques minutes, sans risque | S — moins d'1 semaine |
| 60 | Rapport SEO mensuel envoyé par email (score, progression, actions) | Suivi sans ouvrir l'admin | S — moins d'1 semaine |

## Décisions à prendre avant de démarrer

Ces choix conditionnent l'ordre et l'effort de la phase 1 ; tant qu'ils restent ouverts, les estimations ci-dessus sont indicatives.

- [ ] Montant de l'acompte : pourcentage fixe du devis ou montant par type d'événement ?
- [ ] Prestataire de paiement : Stripe, ou celui de la banque actuelle ?
- [ ] Facturation dans ESIL-LOCATION ou dans le logiciel comptable existant ?
- [ ] Livraison : grille par zones (départements) ou calcul au kilomètre ?
- [ ] Budget et équipe : une personne à temps plein ou un prestataire par phase ?
- [ ] Ouverture d'un second dépôt prévue en 2027 ? (décide de la n° 31)
- [ ] Eric : budget mensuel de l'API Gemini Live, voix et langue, et périmètre des actions autorisées (conseil seul, ou actions dans l'admin après confirmation) ? (décide de la n° 51)
- [ ] Accès Google Search Console et outil de volumes de recherche : lesquels et avec quel compte ? (décide des n° 53 et 54)
