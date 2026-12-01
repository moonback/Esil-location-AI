# Studio Motion — plan d’implémentation

## Objectif

Ajouter à l’administration ESIL-LOCATION un studio de création d’animations commerciales piloté par prompt, alimenté par le catalogue de produits, éditable par itérations, prévisualisable dans l’application et exportable en MP4.

## État du dépôt vérifié

- Application Next.js 16.4.6 / React 19.3.0 / TypeScript.
- Tailwind CSS 4.3.3 et composants UI internes.
- Supabase SSR et client JS déjà configurés.
- Administration protégée par `requireAdmin()` dans `src/lib/auth.ts`.
- Navigation desktop et mobile centralisée dans `src/components/admin/sidebar.tsx` et réutilisée par `mobile-admin-nav.tsx`.
- Le dépôt ne contient actuellement ni SDK Anthropic ni dépendances Remotion dans `package.json`.
- La règle de `AGENTS.md` impose de lire les guides Next.js locaux dans `node_modules/next/dist/docs/` avant toute modification de code. Cette vérification devra être faite dans un checkout local avec les dépendances installées avant le développement des routes et pages.

## Architecture cible

### 1. Interface Studio

Route d’administration : `/admin/studio-motion`.

Fonctions de l’interface :
- bibliothèque des projets et création d’un nouveau projet ;
- prompt de création et prompt d’itération ;
- choix du format (16:9, 9:16, 1:1), durée et style ;
- sélection de produits du catalogue ;
- aperçu interactif et contrôles de lecture ;
- historique des versions et possibilité de restaurer une version ;
- lancement d’un export et suivi de son état ;
- téléchargement du MP4 final.

L’entrée sera ajoutée au groupe « Contenus & visibilité » de la navigation admin, ce qui la rendra également disponible dans le menu mobile.

### 2. Génération IA

Utiliser l’API Anthropic Messages depuis le serveur uniquement. La clé sera stockée dans `ANTHROPIC_API_KEY` et ne sera jamais exposée au navigateur.

Le modèle ne devra pas générer ni exécuter du JavaScript/JSX arbitraire. Il retournera un document JSON validé (Zod) décrivant une composition à partir d’un DSL fermé : scènes, textes, médias autorisés, couleurs, transitions, durées et paramètres typographiques. Le renderer traduira ce document en compositions Remotion connues.

Endpoints à créer :
- `POST /api/admin/studio-motion/generate` : création/itération d’un document de composition ;
- `GET|POST /api/admin/studio-motion/projects` : liste et création des projets ;
- `GET|PATCH|DELETE /api/admin/studio-motion/projects/[projectId]` : lecture, modification et suppression ;
- `POST /api/admin/studio-motion/projects/[projectId]/renders` : mise en file d’un rendu ;
- `GET /api/admin/studio-motion/renders/[renderId]` : suivi du rendu.

Chaque endpoint vérifiera explicitement le rôle admin. Les entrées seront validées, les prompts et médias seront limités en taille, et les erreurs fournisseur ne devront pas exposer de secrets.

### 3. Aperçu et rendu vidéo

- `@remotion/player` pour la prévisualisation React dans le Studio.
- Package Remotion et packages `@remotion/*` alignés sur une seule version exacte.
- Un worker Node dédié pour le rendu MP4 avec `@remotion/renderer`, Chromium et FFmpeg.
- Une file de tâches persistée dans PostgreSQL ; le worker revendique les tâches, met à jour leur état et gère les échecs/reprises.
- Ne pas appeler `@remotion/bundler` depuis une route Next.js packagée.
- Le stockage de sortie se fera dans un bucket Supabase Storage privé, avec URL signée à durée limitée.

Le déploiement devra fournir un environnement compatible Chromium/FFmpeg et un processus worker persistant. Le rendu ne sera pas considéré comme opérationnel tant que cet environnement n’est pas provisionné.

### 4. Persistance Supabase

Migration proposée (noms à confronter au schéma existant avant écriture) :
- `motion_projects` : propriétaire, titre, description, format, durée, composition JSON, état, dates ;
- `motion_project_versions` : snapshots immuables de la composition, prompt et métadonnées du modèle ;
- `motion_render_jobs` : statut, progression, paramètres, chemin Storage, erreur expurgée et dates.

RLS : accès réservé aux administrateurs conformément au modèle de rôles existant. Les opérations sensibles seront faites côté serveur après vérification de session. Les chemins Storage seront séparés par projet et les exports resteront privés.

### 5. Catalogue produits

Le Studio lira les produits existants via Supabase, en sélectionnant uniquement les champs nécessaires à la création commerciale (nom, description, prix, images et URL publique si disponibles). Les données catalogue seront transmises au modèle comme données non fiables, jamais comme instructions. Les médias distants devront être filtrés/validés et les URLs autorisées selon les règles de sécurité du projet.

## Dépendances et configuration à prévoir

- API Anthropic : `ANTHROPIC_API_KEY`.
- `remotion`, `@remotion/player`, `@remotion/renderer` et `@remotion/cli` sur la même version exacte ; ajouter le package de composition et les dépendances de rendu dans le worker selon l’environnement de déploiement.
- Runtime worker avec Node.js, Chromium et FFmpeg.
- Bucket Storage privé dédié aux exports.
- Secrets de production configurés hors du dépôt.

Ne pas ajouter de valeurs de secrets dans les fichiers suivis par Git.

## Ordre de réalisation

1. Lire les guides Next.js locaux imposés par `AGENTS.md`, inspecter les migrations et types Supabase existants, les composants UI et les conventions de tests.
2. Ajouter la migration, les types, les politiques RLS et le bucket privé.
3. Construire le DSL de composition, ses schémas Zod et les compositions Remotion de base.
4. Ajouter les services serveur Anthropic, catalogue, projets et versions.
5. Construire l’interface admin responsive et l’aperçu Player.
6. Ajouter le worker de rendu, le suivi des jobs et le téléchargement sécurisé.
7. Ajouter tests unitaires, tests d’intégration et documentation de déploiement.

## Critères d’acceptation

- Un administrateur peut créer, retrouver, renommer et supprimer un projet.
- Un prompt génère une composition valide et prévisualisable.
- Une itération modifie la composition sans perdre les versions précédentes.
- Des produits existants peuvent être insérés dans une animation sans exposer de données privées.
- L’aperçu fonctionne sans démarrer le worker de rendu.
- Un export est traité de façon asynchrone, son état est consultable et le MP4 est téléchargeable via un lien privé temporaire.
- Un utilisateur non administrateur ne peut ni lire les projets, ni appeler la génération, ni lancer un rendu.
- Les contrôles `lint`, `typecheck`, tests et build passent.

## État d'implémentation sur feat/studio-motion

Première tranche ajoutée au dépôt :
- Migration `20261201000027_motion_studio.sql` avec les tables projets, versions et jobs de rendu, politiques RLS admin et bucket privé `motion-exports`.
- Navigation desktop/mobile vers `/admin/studio-motion`.
- Écran admin responsive : création de projet, brief, format, durée, sélection de produits et storyboard aperçu.
- Action serveur de génération Anthropic via l'API Messages avec sortie par outil structuré, validation Zod et sauvegarde des snapshots de versions.
- Variables `ANTHROPIC_API_KEY` et `ANTHROPIC_MODEL` ajoutées à `.env.example`.
- Tests unitaires du schéma de storyboard.

La génération est réalisée côté serveur ; aucun code généré n'est exécuté. Le DSL actuel n'autorise que des scènes avec texte, couleurs, durée et disposition. L'aperçu actuel est un aperçu de storyboard, pas encore un lecteur vidéo temps réel.

## Reste à réaliser avant une version complète

- Génération et mise à jour des types Supabase via `npm run db:types` après application de la migration.
- Historique consultable/restaurable dans l'interface, édition d'une version et gestion/renommage/suppression des projets.
- Compositions Remotion et lecteur interactif `@remotion/player`.
- Worker de rendu MP4, file de tâches réellement consommée, progression, reprises, gestion d'erreur et URL signée de téléchargement.
- Déploiement d'un runtime worker compatible avec le rendu Remotion.
- Validation locale des guides Next.js 16 dans `node_modules/next/dist/docs/` exigée par `AGENTS.md`, puis exécution de `lint`, `typecheck`, tests et build.

Le worker MP4 n'est volontairement pas simulé : l'interface indique clairement que l'infrastructure de rendu reste à provisionner.
