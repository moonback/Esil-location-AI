# Plan d'implémentation — Agent SEO autonome ESIL-LOCATION

**Statut :** spécification technique, à valider avant développement  
**Branche de travail :** `feat/seo-autopilot-plan`  
**Branche de référence :** `main` (aucune modification directe)  
**Périmètre :** référencement des annonces/fiches de matériel événementiel et des pages de catégories ESIL-LOCATION. Les annonces immobilières ne font pas partie du périmètre.

---

## 1. Objectif produit et règles de fonctionnement

Construire un agent SEO hébergé dans le cloud, exécuté automatiquement chaque jour, qui :

1. découvre les fiches matériel et catégories publiques ;
2. contrôle leur qualité SEO technique et éditoriale ;
3. exploite les données réelles de Google Search Console lorsqu'elle est connectée ;
4. identifie et priorise les opportunités ;
5. produit des propositions argumentées et traçables ;
6. présente ces propositions dans l'administration ESIL-LOCATION ;
7. n'applique aucune modification de contenu ou de référencement sans validation explicite d'un administrateur ;
8. vérifie après publication que la page et ses métadonnées correspondent bien à la modification validée.

L'autonomie concerne donc la veille, l'analyse, la priorisation, la génération des propositions et les rapports. La publication reste sous contrôle humain. Le système ne promet pas une hausse de classement : il mesure des signaux observables (indexation, impressions, clics, CTR, position moyenne) et sépare toujours faits, hypothèses et recommandations.

### Hors périmètre de la première version

- Modification automatique et non validée des fiches ;
- création massive de pages locales ou de contenus sans valeur réelle ;
- achat ou génération artificielle de backlinks ;
- scraping agressif de Google ou de sites concurrents ;
- réécriture automatique des descriptions commerciales longues ;
- changement automatique de slug/URL ;
- promesse de position Google ou de trafic garanti.

---

## 2. État du dépôt observé

Le dépôt est une application Next.js 16 / React 19 en TypeScript, avec Supabase/PostgreSQL, Auth et RLS. Les scripts existants incluent lint, typecheck, tests Vitest, build et tests d'intégration Supabase.

Éléments réutilisables repérés :

- `src/app/(site)/produits/[slug]/page.tsx` : page publique produit, métadonnées Next.js, canonical et JSON-LD de type `Product`/ `Offer` déjà présents ;
- `src/lib/data/catalog.ts` : accès serveur aux produits et catégories actifs ;
- `src/app/sitemap.ts` : sitemap dynamique incluant produits, catégories, pages CMS ;
- `src/app/robots.ts` : règles robots existantes ;
- `src/app/admin/layout.tsx` et `src/lib/auth.ts` : espace d'administration protégé par `requireAdmin()` ;
- `src/components/admin/product-form.tsx` : formulaire de gestion du catalogue ;
- `supabase/migrations/` : migrations SQL versionnées, actuellement jusqu'à la migration 11 ;
- `.env.example` : configuration Supabase et Resend existante.

Constats à traiter pendant l'audit initial :

- les métadonnées des fiches produits sont actuellement dérivées de `name` et `short_description` ; il n'existe pas, dans le schéma produit inspecté, de champs dédiés `seo_title` / `seo_description` ;
- les pages produits contiennent déjà un JSON-LD de base, à enrichir et valider sans créer de données commerciales fictives ;
- le sitemap expose les produits actifs et les catégories sous forme d'URL de catalogue avec paramètre ; il faudra vérifier les URL réellement canoniques et décider si des pages dédiées de catégories existent avant de modifier le sitemap ;
- le dépôt ne déclare pas encore de connexion Search Console ni de service de tâches SEO ; le fournisseur IA retenu pour cette évolution est OpenRouter.

Ces constats proviennent du code consulté sur `main`. Ils devront être revalidés au début du développement, car le dépôt peut évoluer.

---

## 3. Architecture cible

### 3.1 Principe

Garder Next.js et Supabase comme socle de l'application. Ajouter un moteur de tâches cloud séparé de l'affichage web.

Flux cible :

```text
Cron cloud quotidien
       |
       v
Route serveur sécurisée /api/cron/seo
       |
       v
Orchestrateur SEO (serveur uniquement)
       |
       +--> Catalogue Supabase (produits/catégories actifs)
       +--> Crawl HTTP limité du site public
       +--> Google Search Console API (si OAuth configuré)
       +--> Analyse déterministe (règles techniques)
       +--> LLM (propositions éditoriales structurées)
       |
       v
Tâches, audits, propositions et métriques dans Supabase
       |
       v
Administration /admin/seo
       |
       +--> Voir les preuves et aperçus
       +--> Approuver / rejeter / modifier
       +--> Appliquer une proposition approuvée
       +--> Historique et retour arrière
```

### 3.2 Hébergement et planification

**Option recommandée : Vercel Cron + route API Next.js**, si l'application est effectivement déployée sur Vercel. La route est déclenchée quotidiennement, protégée par un secret de cron, et ne doit pas faire dépendre la tâche d'une session navigateur.

Si l'hébergement final n'est pas Vercel, conserver le même orchestrateur et remplacer uniquement le déclencheur par un cron managé compatible (par exemple GitHub Actions planifié ou un ordonnanceur cloud). Ne pas lancer le traitement long dans une requête utilisateur.

- Horaire proposé : tous les jours à 06:00, fuseau `Europe/Paris`.
- Exécution idempotente : une seule exécution logique par date.
- Verrouillage en base pour empêcher deux runs concurrents.
- Traitement paginé et limité pour éviter les timeouts.
- Reprise sur erreur avec backoff, nombre de tentatives plafonné et état d'échec consultable.
- Une exécution manuelle « Lancer un audit » sera disponible pour les administrateurs, avec les mêmes limites et protections.

### 3.3 Composants applicatifs proposés

- `src/lib/seo/collector.ts` : collecte des produits, catégories et URLs canoniques.
- `src/lib/seo/crawler.ts` : vérification HTTP des pages du propre domaine uniquement.
- `src/lib/seo/rules/` : règles SEO déterministes, indépendantes du LLM.
- `src/lib/seo/search-console.ts` : client Google Search Console.
- `src/lib/seo/openrouter.ts` : client serveur OpenRouter, modèle choisi dans `/admin/seo`, sortie JSON validée par Zod ; la clé reste dans `OPENROUTER_API_KEY`.
- `src/lib/seo/orchestrator.ts` : séquence des tâches, priorités et quotas.
- `src/lib/seo/proposals.ts` : création, approbation, rejet et application des propositions.
- `src/app/api/cron/seo/route.ts` : point d'entrée cron protégé.
- `src/app/admin/seo/` : tableau de bord, audits, propositions, réglages et historique.
- `src/components/admin/seo/` : tableaux, comparaison avant/après et actions de validation.

Les modules métier restent côté serveur (`server-only`). Aucun secret, jeton OAuth ou clé LLM ne doit être envoyé au navigateur.

---

## 4. Données et migrations Supabase

Ajouter une migration SQL suivante, sans réécrire les migrations historiques.

### 4.1 Tables proposées

#### `seo_settings`

Configuration globale, une seule ligne active :

- domaine public autorisé ;
- activation/désactivation des runs automatiques ;
- heure et fuseau de planification ;
- fournisseur OpenRouter et modèle sélectionné dans l'administration (identifiant uniquement, jamais la clé) ;
- budgets quotidiens : nombre maximum de fiches analysées, appels IA et tokens ;
- état de connexion Search Console ;
- seuils et règles de validation.

Les secrets restent dans les variables d'environnement / gestionnaire de secrets, pas dans cette table.

#### `seo_runs`

Journal de chaque exécution :

- identifiant, date logique, type (cron ou manuel), statut ;
- début/fin, durée ;
- nombre de pages découvertes, analysées et ignorées ;
- compteurs d'anomalies, propositions, erreurs ;
- résumé lisible ;
- clé d'idempotence unique.

#### `seo_page_audits`

Résultat du dernier audit par URL et historique utile :

- URL, type de page (`product`, `category`, éventuellement `cms`) et identifiant source ;
- date d'audit, statut HTTP, indexabilité, canonical observée ;
- title, meta description, H1, longueur et empreinte du contenu ;
- données structurées détectées et erreurs de validation ;
- liens internes entrants/sortants ;
- score technique explicable et liste de constats ;
- référence au run.

Le score est un outil de tri interne, pas une mesure Google.

#### `seo_proposals`

Propositions en attente de décision :

- page concernée et type de modification ;
- valeur actuelle et valeur proposée ;
- justification, mot-clé ciblé et intention de recherche ;
- preuves et observations sources ;
- niveau de confiance et priorité ;
- statut : `pending`, `approved`, `rejected`, `applied`, `failed`, `superseded` ;
- version/empreinte des données source au moment de la génération ;
- administrateur, date et commentaire de décision ;
- valeur précédente pour permettre le retour arrière.

#### `seo_search_console_daily`

Données agrégées par date, page, requête et appareil selon les dimensions réellement récupérées :

- clics, impressions, CTR, position moyenne ;
- propriété Search Console et période ;
- date de collecte et dimensions ;
- contrainte d'unicité pour empêcher les doublons.

Ne pas prétendre connaître le volume de recherche mensuel à partir de Search Console : les métriques sont celles observées sur la propriété.

#### `seo_agent_events`

Journal d'audit : action, run, page, statut, horodatage, métadonnées non sensibles. Ne jamais journaliser de tokens, secrets ou données personnelles inutiles.

### 4.2 Sécurité et RLS

- Activer RLS sur toutes les nouvelles tables.
- Lecture/écriture des écrans SEO réservée au rôle `admin`.
- Les opérations système utilisent le client Supabase serveur avec clé secrète uniquement dans les routes serveur.
- Les visiteurs anonymes ne lisent aucune table interne SEO.
- Vérifier le rôle admin dans chaque Server Action / Route Handler, pas seulement dans le layout.
- La route cron exige un secret fort en comparaison constante si possible, et rejette toute requête non autorisée.
- Contraintes SQL sur les statuts, types, tailles et identifiants ; indexes sur statut, date, page et run.
- Ne pas exposer l'URL de service-role ou la clé secrète dans `NEXT_PUBLIC_*`.

---

## 5. Cycle autonome d'analyse

### Étape A — Découverte

- Lire les produits actifs et leurs catégories depuis Supabase.
- Lire les catégories actives et les pages CMS publiques pertinentes.
- Construire les URLs à partir du domaine configuré et des slugs existants.
- Ne jamais auditer les pages admin, compte, panier, aperçu, authentification ou API.
- Dédupliquer les URLs et respecter un plafond de pages par run.

### Étape B — Crawl de son propre site

Pour chaque URL :

- requête HTTP avec timeout, taille de réponse plafonnée et user-agent identifié ;
- vérifier code HTTP, redirections, canonical, robots/noindex ;
- extraire title, description, H1, images et attributs alt ;
- vérifier présence et validité syntaxique des données structurées JSON-LD ;
- détecter title/meta manquants ou dupliqués ;
- repérer les liens internes cassés ;
- respecter les limites de débit et ne pas crawler des domaines tiers via redirection.

Le crawler ne doit pas devenir un scanner réseau : n'autoriser que le domaine public configuré, bloquer IP privées et destinations locales, contrôler chaque redirection et refuser les schémas autres que HTTPS/HTTP autorisés.

### Étape C — Règles SEO déterministes

Contrôles prioritaires :

1. page accessible et indexable ;
2. canonical cohérente ;
3. title unique, descriptif et aligné sur le produit ;
4. meta description utile et distincte ;
5. un H1 clair ;
6. contenu informatif réellement disponible (nom, catégorie, caractéristiques, usage) ;
7. images avec alt descriptifs sans bourrage de mots-clés ;
8. JSON-LD valide et fidèle aux données de l'application ;
9. liens internes vers catégorie, produits complémentaires et pages utiles ;
10. présence dans le sitemap et absence de conflit d'URL.

Ne pas inventer disponibilité, stock, prix, marque, caractéristiques, livraison, localisation ou avis. Les données structurées doivent refléter les données réellement affichées.

### Étape D — Données Google Search Console

Connexion OAuth Google avec les scopes strictement nécessaires pour lire les performances et inspecter l'indexation si l'API et les droits du compte le permettent.

- Stocker refresh token chiffré côté serveur (ou dans le coffre de secrets), jamais dans une table lisible par le client.
- Prévoir renouvellement et révocation du consentement.
- Récupérer les performances par page et requête sur des fenêtres terminées (ex. 7, 28 et 90 jours), en tenant compte du délai de disponibilité des données.
- Comparer périodes équivalentes ; ne pas comparer une semaine incomplète à une semaine complète.
- Respecter quotas, pagination et données anonymisées/omises par Google.
- En l'absence de connexion, le moteur fonctionne en mode audit technique et affiche explicitement « données Search Console non connectées ».

La connexion Search Console doit être réalisée par le propriétaire dans une console Google Cloud : créer/choisir un projet, activer l'API Search Console, configurer l'écran de consentement OAuth et les identifiants web, puis autoriser la propriété du site.

### Étape E — Analyse IA

Le LLM ne décide jamais seul de la vérité d'un produit. Il reçoit uniquement les données catalogue et métriques nécessaires, plus les constats calculés.

Il doit retourner un JSON strict validé par Zod contenant :
- titre SEO proposé ;
- meta description proposée ;
- éventuellement recommandation de contenu court ou de maillage ;
- intention et requête cible ;
- justification factuelle ;
- éléments sources utilisés ;
- éléments inconnus à ne pas supposer ;
- score de confiance.

Garde-fous :
- température basse et sortie structurée ;
- consigne explicite de ne pas inventer de faits ;
- validation de longueur et caractères ;
- détection de similarité avec les autres titres/descriptions ;
- détection de cannibalisation entre pages ;
- rejet automatique d'une proposition qui introduit une caractéristique absente du catalogue ;
- limitation du nombre de propositions par page et par run ;
- ne pas réécrire toute la description commerciale dans la première version.

### Étape F — Priorisation

Priorité calculée à partir de règles explicables :

- impact technique bloquant (noindex involontaire, 404, canonical erronée) ;
- impressions présentes mais CTR faible ;
- pages avec impressions et position moyenne proche de la première page ;
- fiche active sans title/meta spécifique ;
- contenu trop similaire à une autre fiche ;
- page importante sans liens internes pertinents.

Afficher les éléments qui ont contribué au score. Éviter les scores prétendument scientifiques.

---

## 6. Workflow de validation humaine

L'écran `/admin/seo` comporte :

1. **Vue d'ensemble** : dernier run, état du cron, pages analysées, propositions à examiner, connexion Search Console.
2. **Propositions** : filtre par priorité, catégorie, type de modification et statut.
3. **Comparaison** : valeur actuelle / valeur proposée, page concernée, preuve et raison.
4. **Actions** : approuver, rejeter, éditer puis approuver.
5. **Application** : applique uniquement les champs approuvés et dont la version source n'a pas changé depuis l'audit.
6. **Historique** : valeur avant/après, auteur de validation, date, résultat de publication et possibilité de restauration.

Règles impératives :

- Aucune publication automatique dans la V1.
- L'approbation est explicite et liée à une proposition précise.
- Avant application, recharger l'enregistrement produit et vérifier son empreinte ; si le contenu a changé, passer la proposition à `superseded` et demander une nouvelle analyse.
- Utiliser une transaction ou une opération serveur atomique autant que possible.
- Journaliser qui a approuvé et appliqué.
- En cas d'échec, ne pas marquer comme appliqué.
- Le retour arrière restaure uniquement les champs SEO gérés par l'agent, jamais le contenu commercial complet.

### Modèle de stockage des métadonnées

Ajouter aux produits des champs dédiés, par migration :
- `seo_title text null`
- `seo_description text null`

Les champs restent facultatifs. Les pages continuent d'utiliser les valeurs de repli actuelles lorsque les champs SEO sont vides. Les métadonnées publiques deviennent :
- title : `seo_title` si présent, sinon le titre actuellement calculé ;
- description : `seo_description` si présent, sinon `short_description` / repli actuel.

Ne pas remplacer le nom commercial, le slug ou la description du produit lors de l'application d'une proposition de métadonnées. Prévoir des champs analogues pour les catégories uniquement après vérification de leur routage public et de leur modèle d'édition.

---

## 7. Interface d'administration

Ajouter un lien « SEO intelligent » dans la navigation admin.

### Tableau de bord

- état de l'agent : actif / pause / erreur ;
- date du dernier et du prochain run ;
- compteurs d'URLs contrôlées ;
- propositions à valider ;
- problèmes techniques critiques ;
- évolution des clics, impressions, CTR et position quand Search Console est connectée ;
- coût IA estimé à partir de la consommation réelle enregistrée (pas une estimation inventée).

### Liste des propositions

Chaque proposition doit afficher :
- nom de la fiche et URL ;
- catégorie ;
- type : title, description, alt, liens internes, données structurées ;
- priorité et confiance ;
- état actuel et version proposée ;
- justification et preuves ;
- boutons approuver, rejeter, éditer.

### Paramètres

- activer / mettre en pause le run quotidien ;
- lancer un audit manuel ;
- connecter / déconnecter Search Console ;
- choisir budget journalier et limites ;
- régler le nombre maximum de fiches par exécution ;
- consulter les erreurs et l'historique.

---

## 8. Plan de réalisation par lots

### Lot 0 — Audit technique ciblé et cadrage

- relire les formulaires produit, actions serveur, schémas Zod et RLS ;
- confirmer l'hébergeur et le domaine de production ;
- valider les routes de catégories et leurs canonicals ;
- établir une baseline SEO ;
- fournisseur retenu : OpenRouter ; modèle sélectionnable dans l'administration ; définir le plafond de dépense et les limites de consommation.

**Livrable :** rapport d'audit et architecture confirmée.

### Lot 1 — Socle de données et sécurité

- migration SQL pour tables SEO et champs dédiés ;
- politiques RLS et indexes ;
- types TypeScript Supabase régénérés ;
- tests d'accès admin/non-admin/anonyme ;
- journalisation et idempotence.

**Critère de sortie :** aucun utilisateur non-admin ne peut lire ou modifier les données SEO internes.

### Lot 2 — Audit déterministe sans IA

- collecteur catalogue ;
- crawler sécurisé et limité ;
- règles title/meta/H1/canonical/robots/JSON-LD/sitemap ;
- stockage des audits et résultats ;
- écran admin de diagnostic.

**Critère de sortie :** l'audit produit un rapport reproductible, même sans clé IA.

### Lot 3 — Suggestions IA en attente

- interface LLM ;
- prompts versionnés ;
- validation Zod et garde-fous anti-invention ;
- génération des titres/descriptions ;
- détection de doublons et propositions concurrentes ;
- interface avant/après et workflow de validation.

**Critère de sortie :** aucune donnée du catalogue n'est modifiée sans approbation explicite.

### Lot 4 — Publication contrôlée et restauration

- application des champs SEO approuvés ;
- vérification de l'empreinte avant écriture ;
- audit trail ;
- restauration des valeurs précédentes ;
- tests de non-régression des pages publiques.

**Critère de sortie :** chaque changement est traçable et réversible.

### Lot 5 — Google Search Console

- projet Google Cloud et OAuth ;
- stockage sécurisé des jetons ;
- synchronisation quotidienne des performances ;
- vue des tendances et opportunités ;
- gestion des quotas, révocation et erreurs.

**Critère de sortie :** les chiffres affichés proviennent de réponses API et affichent leur période.

### Lot 6 — Automatisation cloud et pilote

- cron quotidien ;
- secret d'authentification ;
- verrouillage, reprise et alertes ;
- limites de coût ;
- pilote sur un petit échantillon de fiches ;
- revue manuelle des propositions ;
- extension progressive à tout le catalogue.

**Critère de sortie :** deux exécutions consécutives sans doublons, sans écriture non approuvée et avec un rapport exploitable.

---

## 9. Tests et critères d'acceptation

### Tests unitaires

- calcul des règles et priorités ;
- limites de longueur title/meta ;
- parsing JSON-LD ;
- validation des sorties IA ;
- détection de doublons ;
- idempotence des runs ;
- vérification des empreintes avant application.

### Tests d'intégration

- RLS admin / non-admin / anonyme ;
- création d'un run ;
- sauvegarde d'audit et proposition ;
- approbation puis application ;
- refus d'application après modification concurrente du produit ;
- restauration ;
- route cron avec et sans secret ;
- simulation d'erreur Google et fournisseur IA.

### Non-régression

Exécuter les commandes documentées par le dépôt :
`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, puis les tests d'intégration sur une base Supabase locale dédiée.

### Acceptation fonctionnelle

- l'agent découvre les fiches actives sans exposer de données privées ;
- les audits sont explicables et datés ;
- les recommandations reposent sur des faits présents ;
- aucune publication n'a lieu sans approbation admin ;
- les changements sont visibles sur les pages publiques après application ;
- les valeurs précédentes sont restaurables ;
- les métriques Search Console sont datées et sourcées ;
- le rapport quotidien distingue les actions réalisées des résultats SEO encore non mesurables.

---

## 10. Coûts et maîtrise du budget

Les coûts dépendent du nombre de fiches, du modèle OpenRouter sélectionné, de l'hébergement et des quotas Google. Configurer des limites de dépense côté OpenRouter et limiter le nombre de fiches traitées par exécution.

Mesures de maîtrise :

- règles déterministes exécutées avant tout appel IA ;
- appels IA uniquement sur les pages qui présentent une opportunité ;
- modèle économique pour les brouillons, modèle plus performant seulement pour les cas complexes ;
- cache par empreinte de contenu : pas de nouvelle génération si la fiche n'a pas changé ;
- budget journalier d'appels et tokens ;
- taille de lots limitée ;
- journal des tokens/coûts réels ;
- bouton pause immédiat ;
- mode audit sans IA disponible.

Les coûts fixes potentiels sont l'hébergement/cron et éventuellement la base ; les coûts variables sont principalement les appels IA et les éventuels services externes. Search Console API ne doit pas être présentée comme une source de volume de recherche ou de garantie de ranking.

---

## 11. Variables d'environnement à prévoir

Noms proposés, à adapter à la solution d'hébergement retenue :

- `SEO_CRON_SECRET` : authentifier le déclencheur cloud ;
- `OPENROUTER_API_KEY` : clé OpenRouter, serveur uniquement ;
- `seo_settings.openrouter_model` : identifiant du modèle choisi depuis `/admin/seo` ;
- `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` : OAuth ;
- `SEO_TOKEN_ENCRYPTION_KEY` : chiffrement des jetons persistés si non stockés dans un coffre externe.

Ne pas ajouter de valeurs réelles dans `.env.example`, GitHub Actions, les logs ou les commits. Les secrets doivent être créés directement dans le gestionnaire de secrets de l'hébergeur.

---

## 12. Déploiement et exploitation

1. Fusionner le code après revue de la pull request.
2. Appliquer la migration Supabase en environnement de staging.
3. Configurer les secrets sur l'hébergeur.
4. Connecter Search Console avec le compte propriétaire.
5. Exécuter un audit manuel en staging.
6. Vérifier les propositions sur un petit échantillon.
7. Tester approbation, publication et restauration.
8. Déployer en production avec l'automatisation en pause.
9. Activer le cron en mode audit/suggestions.
10. Observer plusieurs jours, puis autoriser la publication uniquement via les validations de l'administrateur.

### Rapport quotidien

Le rapport affiche :
- date et durée du run ;
- fiches découvertes / analysées ;
- problèmes techniques trouvés ;
- propositions générées / en attente / approuvées / rejetées ;
- changements effectivement appliqués par un admin ;
- données Search Console et période de mesure ;
- erreurs et consommation IA réelle.

Un rapport du lendemain peut confirmer que le crawl, l'audit et les propositions fonctionnent. Il ne peut pas démontrer une progression de classement en 24 heures ; les effets SEO doivent être évalués sur des périodes comparables de plusieurs semaines.

---

## 13. Décisions nécessaires avant le code de production

1. Domaine canonique de production exact (avec ou sans `www`).
2. Hébergeur actuel (Vercel ou autre) et possibilité d'y configurer un cron.
3. Compte Google ayant accès à la propriété Search Console.
4. Budget mensuel plafond OpenRouter et modèle par défaut à utiliser.
5. Volume approximatif de produits actifs.
6. Validation du workflow : l'agent peut analyser et proposer sans intervention, mais toute modification publiée nécessite l'approbation d'un administrateur.

**Décision prise :** OpenRouter est le fournisseur IA ; le modèle est sélectionnable dans `/admin/seo`. Démarrer en mode suggestions uniquement, sans publication automatique ; connecter Search Console ; enfin planifier le run quotidien.

---

## 14. Budget IA et ordonnanceur Netlify (implémentation sur la branche)

- Plafond mensuel enregistré dans `seo_settings.monthly_ai_budget_eur`, valeur initiale : **5,00 €**.
- Journal des coûts par requête dans `seo_ai_usage` : coût OpenRouter en USD, conversion USD/EUR utilisée, modèle, tokens, fiche et exécution.
- Le taux USD/EUR est récupéré au moment du run via Frankfurter. Si le taux est indisponible, les appels IA sont suspendus ; l'audit déterministe continue.
- Le coût est lu depuis `usage.cost` retourné par OpenRouter. Si le fournisseur ne renvoie pas ce coût, une ligne bloquante est enregistrée par précaution.
- Avant chaque appel, le prix du modèle est lu dans le catalogue OpenRouter et un coût maximal est estimé sur une enveloppe prudente de 15 000 tokens d'entrée, 500 tokens de sortie et 15 000 tokens de raisonnement. Si le prix ou le taux de change manque, l'IA est désactivée pour ce run.
- Une fonction SQL réserve atomiquement le budget restant avant chaque appel ; une seule requête IA peut être en vol à la fois, même entre audit manuel et cron. Le coût réel remplace ensuite la réservation. Une requête dont le coût ne peut pas être confirmé bloque le budget par précaution.
- Le traitement limite également à trois appels IA par run afin de rester dans la durée d'exécution synchrone de la route Next.js. Les audits déterministes continuent après suspension IA.
- L'interface SEO affiche la consommation du mois et le plafond. Les propositions restent en attente de validation humaine.
- Netlify : deux fonctions planifiées UTC (06:00 et 07:00) vérifient le fuseau `Europe/Paris` et ne déclenchent le job qu'à 08:00 locale. Une fonction d'arrière-plan lance ensuite la route serveur protégée.
- Secrets Netlify requis : `OPENROUTER_API_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` et `CRON_SECRET`. Ne jamais placer ces valeurs dans le dépôt.
- Les fonctions planifiées Netlify ne s'exécutent que sur un déploiement publié. Le code de cette branche ne démarre donc pas de tâches quotidiennes tant qu'il n'a pas été déployé.
- Avant activation : appliquer la migration `20261201000014_seo_ai_budget.sql`, configurer les secrets, puis tester la fonction depuis l'interface Netlify. Aucun déploiement ni merge n'est réalisé par cette évolution.
