# 02 — Audit technique

## 1. Architecture et stack

Application monolithique modulaire Next.js App Router, React, TypeScript strict, Tailwind CSS, Supabase PostgreSQL/Auth/Storage, Server Components, Server Actions et routes API ciblées. Les responsabilités sont organisées dans `src/app`, `src/components`, `src/lib`, `supabase/migrations`, `tests`, `scripts`, `netlify/functions`.

Dépendances principales relevées dans `package.json` : Next 16.4.6, React/React DOM 19.3.0, TypeScript 5.x, Supabase JS 2.120.0, `@supabase/ssr` 0.12.7, Zod 4.6.7, Vitest 5.1.2, Tailwind 4.3.3, `@google/genai` 3.6.1, Resend 6.41.0, pdf-lib 1.17.1. Les versions exactes résolues doivent être confirmées dans le lockfile et par un audit de dépendances ; aucune conclusion d'obsolescence ne peut être tirée du seul manifeste.

## 2. Constats étayés

| ID | Fichier / emplacement | Constat et conséquence | Criticité | Recommandation |
|---|---|---|---|---|
| TEC-01 | `src/lib/supabase/admin.ts` | Le client secret/service-role contourne la RLS. Le commentaire le limite aux notifications et audits planifiés ; tout nouvel usage augmente fortement le rayon d'impact d'une erreur. | Élevée | Isoler les fonctions privilégiées, minimiser les appels, tests d'autorisation, logs explicites et revue de chaque usage. |
| TEC-02 | `src/app/layout.tsx` | Le layout racine charge les paramètres et les réglages Eric sur l'ensemble des routes. Ajoute une lecture DB globale, y compris pour des pages publiques ; risque de latence et couplage global. | Moyenne | Mesurer le coût ; déplacer le chargement Eric vers un shell conditionnel ou cache serveur sûr si le comportement UX le permet. |
| TEC-03 | `src/lib/services/notifications.ts` | Les notifications sont volontairement encapsulées dans `safely()` et n'interrompent pas la transaction métier. C'est robuste pour le parcours utilisateur, mais l'appelant ne reçoit pas nécessairement l'échec. | Moyenne | Ajouter alertes sur notification_log, retry borné, DLQ et vue de supervision ; distinguer « opération métier réussie » de « notification livrée ». |
| TEC-04 | `src/lib/seo/run-audit.ts`, `src/app/api/cron/seo/route.ts` | Traitement SEO long exécuté après réponse et par cron ; limite d'exécution de route documentée à 60 s. Risque de perte/reprise partielle si le runtime coupe le processus. | Élevée | Vérifier les checkpoints, leases, reprise par lot et idempotence ; si nécessaire adopter une file persistante et worker dédié. |
| TEC-05 | `src/lib/products/semantic-search.ts`, migration 023 | Recherche sémantique synchrone dépendante d'un appel embeddings puis RPC pgvector. Une panne fournisseur ou un modèle incompatible peut dégrader la recherche vocale. | Moyenne | Timeout, circuit breaker, cache embeddings de requête, fallback lexical et mesure de latence/coût. |
| TEC-06 | `next.config.ts` | L'hôte Supabase de production est codé en dur en plus de la configuration issue de l'environnement. Risque de dérive entre environnements ou de blocage d'images d'un projet migré. | Faible à moyenne | Centraliser les domaines autorisés via configuration explicite d'environnement et tests de build. |
| TEC-07 | `supabase/config.toml` | `db.network_restrictions.enabled = false` et CIDR IPv4/IPv6 ouverts par défaut dans la configuration locale. Ce n'est pas la preuve de la configuration distante, mais ne doit pas être repris tel quel comme politique de production. | Élevée si répliqué en prod | Définir restrictions réseau, TLS et politique d'accès DB de production ; documenter les différences local/prod. |
| TEC-08 | `supabase/migrations/20261130000003_rls.sql` | Les privilèges DML sont initialement accordés aux rôles authenticated puis bornés par RLS/policies et révocations. La sécurité dépend donc de la couverture exhaustive des policies sur chaque table ajoutée. | Élevée | Tests automatisés par table/opération/acteur ; vérifier tables futures et fonctions SECURITY DEFINER. |
| TEC-09 | `src/app/actions/admin-catalog.ts` | Les actions d'admin utilisent `requireAdmin()` et Zod ; les uploads contrôlent les signatures et limitent les images. Bon socle, mais les limites et contrôles doivent être cohérents pour tous les points d'entrée et médias. | Moyenne | Inventaire complet des actions, limites, MIME réel, taille, quotas, antivirus éventuel et nettoyage des objets orphelins. |
| TEC-10 | `docs/SEO_AGENT_IMPLEMENTATION_PLAN.md` vs code/README | Spécification ancienne indiquant migrations jusqu'à 11 et absence de champs SEO dédiés, alors que l'état actuel documente des migrations jusqu'à 39 et les champs SEO. | Moyenne | Marquer les plans obsolètes, dater chaque doc et définir un index documentaire de référence. |

## 3. Base de données et intégrité

Points positifs vérifiés :
- PostgreSQL comme source de vérité métier.
- Prix en centimes entiers, dates inclusives et bornage à 366 jours.
- Numérotation via séquences.
- Contraintes, triggers, RPC et fonctions privées pour les invariants.
- Disponibilité quotidienne et verrouillage des lignes produit `FOR UPDATE` à la confirmation.
- RLS activée dès les migrations initiales ; fonctions sensibles avec contrôle de rôle.
- Journal des mouvements de stock et audit.

Limites :
- Le modèle décrit est centré sur produits et quantités ; pas d'entité Asset/Serial pour chaque unité.
- Pas de tables de coûts d'acquisition, dépréciation, maintenance, factures/paiements ou dépôts de garantie dans le domaine principal listé.
- Historisation des modifications à vérifier table par table : `audit_log` existe, mais couverture, acteur, diff avant/après, rétention et immutabilité non audités exhaustivement.
- La migration 029 indique explicitement que les demandes préexistantes conservent leur ancienne valeur de jours facturés et qu'un devis créé après modification de la grille utilise la nouvelle grille : documenter cette règle de transition et la tester.
- Saut de numéro 038 dans la liste README : à expliquer ou confirmer comme numéro réservé/supprimé ; ne pas en déduire une migration manquante sans vérification.

## 4. Qualité, tests et dette

Scripts déclarés : `lint`, `typecheck`, `test`, `test:integration`, `build`. Les suites unitaires couvrent les calculs, CMS, SEO, PDF, import, uploads, navigation, Eric et les opérations catalogue. Les tests d'intégration utilisent Supabase local et peuvent réinitialiser cette base.

**Non vérifié dans cette mission :** exécution des commandes, couverture chiffrée, mutation testing, tests E2E métier, temps de build, métriques de complexité, analyse statique sécurité et audit CVE. Les tests qui dépendent de variables Supabase peuvent échouer au chargement sans environnement configuré.

Actions recommandées :
1. Publier un pipeline CI bloquant : lint + typecheck + unit + build.
2. Ajouter un job d'intégration Supabase isolé, jamais lié à la production.
3. Ajouter tests E2E des scénarios critiques : double réservation concurrente, acceptation d'un devis expiré, confirmation location, retours partiels, RLS customer/admin.
4. Générer couverture et rapport dépendances ; fixer des seuils réalistes après baseline.
5. Ajouter tests de migration depuis une base vide et depuis la dernière version de schéma supportée.

## 5. Architecture recommandée

Conserver le monolithe modulaire. Ne pas introduire maintenant de microservices ni de bus Kafka. Extraire seulement des workers persistants si les traitements asynchrones deviennent critiques. Formaliser les modules domaine (catalogue, demandes, devis, location, stock, finance, parc, CRM, IA) avec des contrats internes clairs. Centraliser l'observabilité et les conventions d'erreur, sans réécriture générale.

## 6. Vérifications à effectuer avant toute décision technique

Lire les fichiers non inspectés : `src/proxy.ts`, toutes les routes API, Server Actions commerciales, tous les SQL de migration et politiques Storage, `.github/workflows`, `netlify/functions`, lockfile, `.env.example`, scripts, tous les tests. Exécuter les contrôles sur un clone isolé et un Supabase local. Vérifier la configuration effective du projet Supabase et du fournisseur d'hébergement ; les fichiers locaux ne prouvent pas la configuration distante.
