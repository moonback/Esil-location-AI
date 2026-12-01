# Audit et optimisation SEO — ESIL-LOCATION (décembre 2026)

Branche : `feat/seo-global-optimization` (non commitée, non poussée).
Complète `docs/SEO_AGENT_IMPLEMENTATION_PLAN.md`, sans le remplacer.

## 1. État initial (phase 1)

| Domaine | État avant | Constat |
|---|---|---|
| Fiches produits | Opérationnel | Titre/description/mots-clés SEO dédiés, audit déterministe, propositions OpenRouter validées par Zod, budget atomique, validation humaine, historique. |
| Catégories | Partiel | Pages publiques réelles (`/catalogue?categorie=slug`, canonique cohérente), mais pas de champs SEO dédiés. La meta description réutilisait la description courte (jusqu’à 1 000 car.). |
| Pages CMS / blog | Partiel | Métadonnées dérivées du titre éditorial. Pas de titre SEO indépendant, pas de mot-clé, pas d’audit. |
| Sitemap | Défauts | Contenait `/demande-de-devis` (noindex), ainsi que des produits et sous-catégories dont la catégorie parente est masquée (ces URL renvoient une 404). |
| Canonique | Défaut | La page d’accueil n’avait pas de canonique. |
| Open Graph | Défaut | Fusion superficielle de Next : un `openGraph` défini sur une page écrasait `siteName` et `locale` du layout. |
| JSON-LD | Défauts mineurs | `Offer` déclarait `OutOfStock` alors que la page affiche « Sur demande ». `BlogPosting` n’avait ni `publisher` ni `mainEntityOfPage`. |
| robots.txt / noindex | Correct | Les pages admin, compte, panier, authentification, devis privés, API et aperçus sont exclues. La sécurité reste assurée par l’application et RLS. |
| Search Console | Absent | Aucune intégration. |
| Similarité / contenu dupliqué | Absent | Seuls les titres et mots-clés identiques étaient détectés. |

## 2. Réalisé

### Corrections techniques
- Canonique `/` sur la page d’accueil, posée sur la page et non dans un layout (sinon elle serait héritée).
- `siteOpenGraph` (`src/lib/seo/metadata.ts`) est appliqué aux pages produit, catégorie, CMS, blog et à l’accueil.
- Meta description des catégories : priorité à la description SEO ; à défaut, description courte tronquée proprement à 160 caractères.
- Sitemap : uniquement des URL indexables. Les catégories masquées et leurs produits en sont retirés, avec la même règle que le catalogue (`categoryTree`).
- `Offer.availability` n’est déclarée que si le stock est positif, ce qui correspond à l’affichage.
- `BlogPosting` : ajout de `publisher` (renvoie vers `#entreprise`), `mainEntityOfPage` et `inLanguage`.

### SEO des catégories
- Migration `20261201000033_seo_categories_pages.sql` : `categories.seo_title`, `seo_description` et `seo_focus_keyword`, tous facultatifs.
- Ces champs sont éditables dans Admin › Catégories (section « Référencement ») et utilisés par `generateMetadata` du catalogue.
- Les URL ne changent pas : `/catalogue?categorie=` reste la canonique. Aucune redirection n’est nécessaire.

### SEO des pages CMS et du blog
- `seo_title` et `focus_keyword` sont ajoutés au JSON du contenu (`contentSchema`, valeur par défaut `""`). Aucune migration n’est nécessaire et les anciens instantanés publiés restent lisibles (test à l’appui).
- Le titre SEO sert de `<title>` ; le titre éditorial reste le H1.

### Moteur d’audit étendu (`src/lib/seo/page-audit.ts`)
- `auditCategorySeo` détecte : catégorie sans produit actif (critique), texte de présentation absent ou court, métadonnées manquantes ou trop longues, titre en double, cannibalisation de mot-clé, contenu dupliqué, image absente.
- `auditCmsSeo` détecte : article trop court, absence d’objectif de recherche, titre ou description non optimisés, chapô faible, absence d’intertitres, absence de liens internes, images sans texte alternatif, image de partage absente, contenu similaire à une autre page.
- `findNearDuplicates` mesure la similarité de Jaccard sur des séquences de 3 mots (seuil 0,6). Elle s’applique aussi aux fiches produits (constat `content_duplicate`).
- Ces audits sont intégrés à `executeSeoAudit` (manuel et cron) et produisent uniquement des constats : pas d’IA, pas de proposition. Une erreur à cette étape est journalisée sans faire échouer l’audit des produits. Les compteurs sont enregistrés dans `seo_runs.summary`.
- `/admin/seo` comporte un panneau « Catégories, pages et articles » avec lien vers l’éditeur. Les scores produits ne sont plus mélangés à ces nouveaux audits.

### Google Search Console (lecture seule)
- Migration `20261201000034_seo_search_console.sql` : table `seo_search_console_daily` (date, page, requête, appareil, clics, impressions, CTR, position), lecture réservée aux admins via RLS, plus deux fonctions d’agrégation en `security invoker`.
- `src/lib/seo/search-console.ts` (fonctions pures, testées) : périodes de 28 jours complets avec 3 jours de décalage, analyse des réponses validée par Zod, et règles d’opportunité explicables : CTR faible, deuxième page, pages en baisse ou en hausse, requêtes sans réponse, longue traîne, cannibalisation.
- `src/lib/seo/search-console-sync.ts` : authentification par **compte de service** (JWT signé avec `node:crypto`, scope `webmasters.readonly`) et upsert idempotent. **Écart volontaire avec le plan initial (OAuth)** : aucun jeton à stocker, chiffrer ou renouveler.
- Synchronisation quotidienne dans `/api/cron/seo`, après l’audit. Un échec n’affecte jamais l’audit et est consigné dans `seo_agent_events`. Un bouton « Synchroniser » est disponible dans l’admin.
- Le panneau admin affiche les périodes, les évolutions et les seuils de chaque règle. Sans connexion, il affiche la procédure de configuration et le reste du moteur continue de fonctionner.

## 3. Fichiers

Créés : `src/lib/seo/{metadata,page-audit,search-console,search-console-sync}.ts`, `src/components/admin/seo-search-console.tsx`, `tests/unit/{seo-pages,seo-search-console}.test.ts`, les deux migrations, ce document.

Modifiés : `src/app/sitemap.ts`, `src/app/(site)/{page,catalogue/page,produits/[slug]/page,blog/[slug]/page}.tsx`, `src/lib/data/cms.ts`, `src/lib/cms/schema.ts`, `src/components/admin/cms/page-editor.tsx`, `src/components/admin/category-dialog.tsx`, `src/app/admin/categories/page.tsx`, `src/lib/validation.ts`, `src/app/actions/{admin-catalog,admin-seo}.ts`, `src/lib/seo/{audit,run-audit}.ts`, `src/app/admin/seo/page.tsx`, `src/app/api/cron/seo/route.ts`, `src/types/database.ts` (modifié à la main : Supabase local indisponible), `.env.example`.

## 4. Mise en production

1. Appliquer les migrations `…033` puis `…034` en staging, puis en production, de préférence avec `supabase db push`. Si elles sont appliquées à la main dans l’éditeur SQL, elles ne sont pas enregistrées dans `supabase_migrations.schema_migrations`. Il faut alors exécuter ensuite `supabase migration repair --status applied 20261201000033 20261201000034`, sinon un futur `db push` tentera de les rejouer et échouera.
2. Régénérer les types : `npm run db:types` (base locale) et comparer avec les modifications faites à la main.
3. Search Console (facultatif) :
   1. Dans Google Cloud, créer un projet et activer « Google Search Console API ».
   2. Créer un compte de service et une clé JSON.
   3. Dans Search Console › Utilisateurs, ajouter l’e-mail du compte de service avec le droit « Restreint ».
   4. Dans les variables Netlify, définir `GSC_SERVICE_ACCOUNT_EMAIL`, `GSC_SERVICE_ACCOUNT_PRIVATE_KEY` et `GSC_SITE_URL`.
4. Netlify : aucune nouvelle fonction. La synchro passe par la route cron existante (`CRON_SECRET`).
5. Lancer un audit manuel, puis relire les constats catégories et CMS avant d’activer le cron.

## 5. Limites et travaux non réalisés

- **Crawler HTTP** : non développé. Un crawler mal protégé contre le SSRF serait pire que pas de crawler. L’audit reste fondé sur les données et ne contrôle pas le HTML servi.
- **Propositions IA pour catégories et pages CMS** avec application et retour arrière : non faites, car `seo_proposals.product_id` est NOT NULL et le flux d’application ne gère que les produits. C’est la prochaine étape logique.
- **Pages locales** : aucune génération automatique (c’est explicitement interdit). Le CMS permet déjà de créer à la main une page locale avec un contenu vérifié et une validation humaine.
- **Maillage interne** : les liens internes sont comptés dans les pages CMS (constat « aucun lien »). Il n’y a pas encore de recommandations de liens ni de détection des pages orphelines.
- **`LocalBusiness.areaServed`** : renseigné avec la ville de l’entreprise. Il faudra un champ « zones desservies » vérifiées pour être plus précis.
- **Core Web Vitals** : pas de mesure réelle (pas de RUM ni Lighthouse en production). Les images utilisent déjà `next/image` et les polices non utilisées ne sont pas préchargées.
- **Export CSV et rapport quotidien envoyé** : non faits. L’historique des audits et le résumé de chaque exécution restent visibles dans l’admin.
- **Tests d’intégration RLS** des nouvelles tables : non exécutés (Docker et Supabase local arrêtés).
- **Volume Search Console** : l’agrégat par page est soumis à la limite de 1 000 lignes de PostgREST. Au-delà de 1 000 pages présentes dans Search Console, les totaux affichés seraient sous-estimés (environ 300 URL aujourd’hui). La synchro s’exécute dans la route cron (`maxDuration = 60`), après l’audit. Un import interrompu n’avance pas le point de reprise et sera recommencé au passage suivant.
