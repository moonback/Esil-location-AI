# 01 — Audit global ESIL-LOCATION

**Date : 2 décembre 2026** · **Base analysée : `main`** · **Branche documentaire : `docs/audit-strategique-global`**

## 1. Synthèse de l'état réel

ESIL-LOCATION est une application web de location de matériel événementiel structurée autour d'un processus commercial sur devis. Ce n'est ni un simple prototype ni encore un ERP complet de location. Le socle transactionnel est déjà conséquent : catalogue, demandes, devis, réponse client, confirmation manuelle, suivi opérationnel d'une location, stock quantitatif, CMS, SEO assisté et assistant vocal administrateur.

**Maturité estimée :**
- Produit web / catalogue / acquisition : **avancée**.
- Processus devis et cycle de location : **intermédiaire à avancée**.
- Gestion de parc : **intermédiaire**, car le stock est principalement quantitatif par produit.
- ERP financier : **faible** (pas de paiement, facturation comptable, avoirs, rapprochement ni comptabilité analytique démontrés).
- IA : **intermédiaire**, avec deux cas d'usage spécialisés et des garde-fous, mais pas de plateforme multi-agent.
- Exploitation SaaS multi-entreprise : **non démontrée** ; le modèle visible est celui d'une agence unique.
- Sécurité applicative : **socle sérieux**, à compléter par une revue indépendante et des preuves d'exploitation.

Ces niveaux sont des appréciations qualitatives à partir des fichiers inspectés, pas une certification ni un score de couverture.

## 2. Périmètre effectivement inspecté

Lecture du README par sections, du cahier des charges, du plan Eric, du plan d'agent SEO, du package, de la configuration Next/Supabase, du layout, des services de notification, des clients Supabase, de l'authentification, des Server Actions catalogue, du moteur SEO, de la synchronisation Search Console, des outils Eric, de la route de jeton, et d'un échantillon de migrations initiales, RLS/RPC, IA et tarification.

Migrations inspectées : schéma initial, fonctions, RLS, RPC, Eric (017, 019, 022), recherche vectorielle (023), tarification dégressive (029), purge (037), nom Eric (039). Le README répertorie les migrations 001 à 039 avec un saut de numéro 038. Le cahier des charges indique une base au 20261202000037, alors que le README mentionne également 039.

**Limite importante :** l'accès GitHub disponible dans cette session ne fournit pas de listing récursif complet du dépôt ni de checkout local. Tous les composants, toutes les migrations, toutes les routes, tous les tests et toutes les configurations n'ont donc pas été lus individuellement. Les constats ci-dessous distinguent explicitement les preuves inspectées des déclarations README/cahier des charges. Une revue fichier par fichier et l'exécution des tests restent à faire avant de qualifier cet audit d'exhaustif.

## 3. Cartographie fonctionnelle vérifiée par documentation et échantillons de code

| Domaine | État observé |
|---|---|
| Site public | Catalogue paginé, catégories hiérarchiques, recherche, filtres, fiches, comparaison, panier, demande de devis, contact, blog/FAQ/pages CMS, SEO technique |
| Compte client | Inscription/connexion email, confirmation, récupération, historique demandes/devis, profil |
| Commercial | Demande, traitement administratif, devis brouillon, envoi PDF/lien secret, acceptation/refus en ligne |
| Location | Confirmation par équipe, préparation, livraison, retour, clôture, annulation |
| Stock | Quantités, mouvements, calcul quotidien de disponibilité, verrouillage produit à la confirmation |
| Administration | Produits, catégories, demandes, devis, locations, clients, stock, CMS, médias, messages, paramètres |
| IA | SEO OpenRouter avec validation humaine ; Eric Gemini Live pour administrateurs ; recherche sémantique du catalogue |
| Intégrations | Supabase, Resend, OpenRouter, Gemini, Google Search Console, Netlify Scheduled Functions |
| Tests | Vitest unitaires et intégration Supabase ; Playwright utilisé pour captures, pas preuve de tests E2E complets |

## 4. Forces structurantes

1. **Règles métier côté PostgreSQL** : prix recalculés, périodes inclusives, limites de durée, vérification de disponibilité, verrous `FOR UPDATE`, fonctions RPC transactionnelles.
2. **Séparation des identités** : rôle customer/admin, `auth.getUser()`, contrôles dans les Server Actions et politiques RLS.
3. **Prudence commerciale** : devis explicitement distinct d'une réservation ferme ; réponse par lien secret avec statut et validité.
4. **Traçabilité existante** : journal de stock, audit_log, notification_log, historique des propositions Eric et sessions.
5. **IA contrôlée** : SEO en mode déterministe de repli, budget, empreinte SHA-256 des faits et validation éditoriale ; Eric n'exécute pas directement les opérations sensibles.
6. **Architecture progressive** : Next.js App Router, Server Components, Server Actions, Supabase et RPC ; aucune justification à une réécriture totale.
7. **Tests ciblés** : calculs tarifaires, CMS, navigation, PDF, SEO, uploads, import, règles de stock et RLS selon la documentation.

## 5. Faiblesses majeures et risques de maturité

- **Parc trop abstrait pour une exploitation avancée** : un produit avec stock global ne suffit pas pour identifier chaque exemplaire, son état, sa localisation, ses accessoires, son historique de panne et son cycle de vie.
- **Processus post-devis incomplet** : pas de preuve de contrat signé, caution, paiement, facture, avoir, impayé, pénalité ou litige outillés.
- **Opérations terrain limitées** : les statuts préparation/livraison/retour existent, mais pas de preuve d'une checklist détaillée, scan unitaire, photos horodatées, signature de remise ou dispatch transport.
- **Pilotage financier incomplet** : le CA issu des devis/locations peut être suivi partiellement, mais marge, coût complet, amortissement et rentabilité réelle nécessitent des données de coûts absentes du modèle décrit.
- **Organisation et autorisations** : le rôle applicatif documenté est binaire customer/admin. Pas de preuve de rôles opérationnels fins, d'équipes ou d'affectation de tâches.
- **Observabilité** : logs applicatifs et tables de journalisation présents, mais pas de preuve de traces distribuées, alerting, SLO, suivi centralisé des erreurs ou tableaux de coûts consolidés.
- **Tâches asynchrones** : l'audit SEO s'appuie sur `after()` et des fonctions planifiées ; vérifier les reprises, verrous, timeouts et idempotence sous contrainte d'hébergement.
- **Documentation divergente** : le plan SEO décrit un ancien état (migration 11, absence de champs SEO produit) qui ne correspond plus au README et au code consulté ; `docs/SEO_AUDIT_2026-12.md` est référencé par README mais n'a pas été récupéré à ce chemin dans cette session. Cahier des charges arrêté à migration 037, README cite aussi 039.

## 6. 10 évolutions les plus stratégiques

1. Modèle d'inventaire hybride : stock quantitatif + exemplaires sérialisés.
2. Cycle complet de préparation / départ / retour avec checklist, accessoires, photos et anomalies.
3. Contrats, signature électronique, dépôt de garantie et paiements.
4. Facturation, avoirs, échéances et rapprochement comptable.
5. Permissions granulaires et équipes.
6. Journal d'audit exploitable et observabilité opérationnelle.
7. Planning consolidé et alertes de conflits/retards.
8. CRM avec historique, segmentation, relances et comptes entreprise.
9. Entrepôt analytique léger et KPI de parc/finance.
10. Copilote métier en lecture seule puis propositions validées, avant toute autonomie élargie.

## 7. Conclusion dirigeant

Le projet possède un socle web transactionnel et des mécanismes de sécurité/données au-dessus d'un MVP classique. Il ne faut pas le vendre ni le concevoir comme un ERP complet de location à ce stade. Le meilleur investissement n'est pas d'ajouter immédiatement dix agents IA : il faut d'abord rendre le cycle de vie matériel et financier mesurable, traçable et fiable. L'IA doit ensuite agir sur des processus stabilisés et des données de qualité.

## 8. Vérifications encore requises

- Listing exhaustif et lecture de tous les fichiers source, tests, migrations, workflows et fonctions Netlify.
- Exécution réelle : lint, typecheck, unit tests, build, tests d'intégration sur Supabase local.
- Analyse des dépendances transitive/directes et audit CVE à date.
- Revue de toutes les politiques RLS, GRANT, SECURITY DEFINER, search_path, RPC et Storage.
- Revue visuelle des parcours desktop/mobile et tests clavier/lecteur d'écran.
- Vérification de la production : logs, sauvegardes, restauration, alertes, configuration de secrets, DNS/SMTP et politique de conservation.
- Validation métier avec l'agence : volumes, parc, taux de rotation, règles de livraison, assurances, contrats et comptabilité.
