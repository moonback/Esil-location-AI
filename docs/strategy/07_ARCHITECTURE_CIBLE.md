# 07 — Architecture cible (horizon 3–5 ans)

## 1. Décision directrice

Conserver le monolithe modulaire Next.js + Supabase/PostgreSQL. Renforcer les frontières domaine et extraire des workers persistants seulement pour les traitements longs/fiables. Aucune réécriture globale n'est justifiée par les éléments inspectés.

## 2. Architecture logique

- **Canaux** : site public, espace client, back-office, PWA terrain, interface copilote.
- **Application** : routes/pages Next.js, Server Actions/API, validation Zod, auth et permissions.
- **Domaines** : Catalogue, Pricing, Availability, Quotes, Rentals, Fleet/Assets, Operations, CRM, Billing, CMS, Notifications.
- **Données** : PostgreSQL transactionnel, Storage privé/public selon classification, tables d'audit, vues de reporting.
- **Async** : outbox transactionnelle, file de jobs persistante, workers idempotents, retries/backoff et DLQ.
- **IA** : AI Gateway, Context Builder, Tool Registry, Policy Engine, Orchestrator, evaluation/telemetry.
- **Intégrations** : paiement, signature, comptabilité, email/SMS, Google, fournisseurs IA.

## 3. Données métier

Ajouter progressivement :
- `assets` (exemplaire sérialisé), `asset_events`, `asset_locations`, `asset_status`.
- `product_components` / `kits` et règles de disponibilité calculée.
- `maintenance_orders`, `maintenance_plans`, `downtime_periods`.
- `rental_checklists`, `rental_checklist_items`, `handover_evidence` (photos, signatures, horodatages).
- `organizations` / `customer_accounts`, `contacts`, `sites`, `crm_activities`, `tasks`.
- `contracts`, `contract_versions`, `signature_events`.
- `invoices`, `credit_notes`, `payments`, `payment_allocations`, `deposits`.
- `cost_entries`, `asset_acquisitions`, `depreciation_policies`.
- `outbox_events`, `jobs`, `job_attempts`, `ai_runs`, `ai_tool_calls`, `ai_approvals`.

Éviter de créer immédiatement toutes ces tables : concevoir chaque migration avec le parcours et les invariants correspondants. Ne pas casser les tables existantes ni réécrire l'historique.

## 4. Disponibilité

Créer une fonction de disponibilité unique et testée qui agrège :
- engagements confirmés et options temporaires ;
- dates inclusives, horaires si nécessaires ;
- buffer préparation/retour/nettoyage ;
- maintenance/immobilisation ;
- stock quantitatif et actifs sérialisés ;
- kits et accessoires obligatoires ;
- dépôts et transferts.

La règle doit être exécutée dans une transaction avec verrouillage cohérent et idempotence. L'UI affiche un résultat daté et explicite : disponible, partiel, indisponible, sous réserve de contrôle.

## 5. Sécurité

- Auth Supabase conservée ; MFA administrateur à prioriser.
- Permissions par rôle + permission d'action + périmètre organisation/site ; vérifier dans chaque Server Action et RPC.
- RLS « deny by default », GRANT minimaux, revue SECURITY DEFINER/search_path et tests négatifs.
- Service role réservé aux workers/fonctions explicitement justifiés.
- Secrets uniquement dans le gestionnaire de secrets de l'hébergeur ; rotation et séparation dev/staging/prod.
- Storage avec buckets privés pour contrats, pièces justificatives et photos de sinistre ; URLs signées et expiration.
- Journal d'audit append-only pour actions sensibles ; données de santé/paiement non nécessaires non collectées.
- RGPD : registre de traitements, bases légales, minimisation, rétention, droits d'accès/effacement, sous-traitants, transferts et DPA.

## 6. Événements et tâches

Ne pas introduire Kafka pour une agence mono-site. Commencer par une outbox PostgreSQL et un worker (cron/queue managée) :
- événement écrit dans la même transaction que l'opération ;
- worker acquiert un lease, traite avec idempotency key, marque succès/échec ;
- retry exponentiel borné, DLQ et interface de reprise ;
- événements métier : QuoteSent, QuoteAccepted, RentalConfirmed, AssetCheckedOut, AssetReturned, InvoiceIssued, PaymentReceived.

Les tâches doivent survivre au redéploiement et au timeout de la requête web. `after()` est acceptable pour du travail best-effort, pas pour un processus métier durable.

## 7. IA et agents

Le modèle appelle des outils, jamais directement la base. Tool Registry expose des contrats typed ; Policy Engine classe chaque outil en lecture/proposition/action ; approbation signée par un utilisateur ; orchestrateur stocke l'état et les résultats. Fournisseur IA interchangeable via gateway. Les workflows métier restent déterministes.

## 8. Observabilité et exploitation

- Logs JSON corrélés par request_id, actor_id, entity_id, job_id.
- Traces sur routes, RPC, fournisseurs et workers.
- Métriques : erreurs, latence p50/p95, saturation DB, files d'attente, taux de reprise, disponibilité, coûts IA.
- Alertes : échec paiement/signature, stock incohérent, job bloqué, emails en échec, budget IA, sauvegarde non vérifiée.
- SLO internes : disponibilité application, délai d'envoi de devis, réussite des jobs, RPO/RTO validés.
- Sauvegardes automatiques et tests périodiques de restauration.

## 9. Conserver / améliorer / ajouter / éviter

| Décision | Éléments |
|---|---|
| Conserver | Next.js, TypeScript, PostgreSQL, Supabase Auth/RLS/Storage, Zod, RPC métier, tests Vitest |
| Améliorer | permissions, disponibilité, observabilité, CI, workers, audit, versionnement devis |
| Refactoriser | services métier partagés, contrats d'erreurs, appels privilégiés, intégrations IA |
| Ajouter | actifs, maintenance, checklists, contrats, factures/paiements, CRM, PWA, outbox, AI gateway |
| Éviter | microservices prématurés, Kafka, vector DB séparée si pgvector suffit, modèle IA qui décide de la disponibilité, réécriture totale |

## 10. Stratégie de déploiement

Branches protégées, PR obligatoires, CI verte, migrations forward-only et compatibilité N/N-1. Déployer d'abord migration additive, ensuite code compatible, puis backfill contrôlé, enfin contraintes strictes. Feature flags pour les nouveaux parcours. Staging avec données synthétiques/anonymisées. Aucun test destructif sur la production.
