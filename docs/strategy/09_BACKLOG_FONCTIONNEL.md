# 09 — Backlog fonctionnel structuré

Ce backlog transforme la roadmap en lots de développement. Les identifiants sont stables et peuvent devenir des tickets GitHub. Les modules sont indicatifs ; le découpage final dépend de l'architecture réellement confirmée par la revue exhaustive.

## Convention
Chaque item précise : description, problème, valeur, priorité, complexité, impact, dépendances, modules, changements, critères d'acceptation, KPI et risques.

| ID | Fonctionnalité / description | Problème / valeur | Prio. | Complexité / impact | Dépendances | Modules / changements | Critères d'acceptation | KPI / risques |
|---|---|---|---|---|---|---|---|---|
| ESIL-001 | CI qualité complète | Éviter régressions ; confiance livraison | P0 | Moyenne / très élevé | Inventaire scripts | GitHub Actions, tests | PR bloquée si lint/typecheck/unit/build échoue | CI verte ; tests instables |
| ESIL-002 | Matrice RLS/RPC/Storage | Réduire exposition données | P0 | Élevée / très élevé | Inventaire SQL | Supabase/auth | Tests anon/customer/admin pour chaque table et RPC | Échecs accès ; policies trop strictes |
| ESIL-003 | Observabilité | Détecter erreurs/jobs/IA | P1 | Moyenne / élevé | Choix outil | Logs, jobs, notifications | Erreur simulée traçable avec request_id | MTTR ; PII dans logs |
| ESIL-004 | Permissions métier | Rôle binaire insuffisant | P1 | Élevée / élevé | Matrice rôles | Auth, RLS, admin | Chaque action vérifiée côté serveur/DB | Accès indus ; complexité RBAC |
| ESIL-005 | Planning unifié | Éviter oublis départ/retour | P1 | Moyenne / très élevé | Statuts fiables | Rentals, admin | Liste jour/semaine et alertes retard | Retards ; surcharge UI |
| ESIL-006 | Checklists départ/retour | Prouver état et complétude | P1 | Élevée / très élevé | Stock, Storage | Rentals, mobile | Contrôle complet ou dérogation tracée | Checklists complètes ; friction |
| ESIL-007 | Actifs sérialisés | Suivre unités à valeur | P1 | Très élevée / très élevé | Inventaire | Stock, catalogue | Actif unique non réservable en chevauchement | % parc tracé ; migration |
| ESIL-008 | Kits et accessoires | Disponibilité des ensembles | P1 | Élevée / élevé | Modèle stock | Catalogue, disponibilité | Pack indisponible si composant obligatoire manque | Erreurs préparation ; règles |
| ESIL-009 | Immobilisations | Écarter matériel non louable | P1 | Moyenne / élevé | Disponibilité unifiée | Stock, maintenance | Période d'arrêt retirée du stock disponible | Pannes ; faux blocages |
| ESIL-010 | Maintenance | Historique, préventif/correctif | P2 | Élevée / élevé | Actifs | Maintenance, stock | Ordre de travail lié à actif et coût | Coût entretien ; qualité saisie |
| ESIL-011 | Contrats versionnés | Formaliser engagement | P1 | Élevée / très élevé | Validation juridique | Quotes, rentals, documents | Signature horodatée et version immuable | % contrats signés ; conformité |
| ESIL-012 | Dépôts/cautions | Couvrir risques financiers | P1 | Très élevée / élevé | PSP, règles métier | Finance, rentals | Autorisation/capture/remboursement idempotents | Litiges ; chargebacks |
| ESIL-013 | Factures/avoirs/paiements | Cycle financier absent | P1 | Très élevée / très élevé | Conseil comptable, PSP | Billing | Totaux et allocations réconciliés | DSO/impayés ; conformité |
| ESIL-014 | CRM comptes/contacts/sites | Historique client dispersé | P1 | Élevée / élevé | Modèle client | CRM, demandes | Timeline et doublons gérés | Réachat ; qualité données |
| ESIL-015 | Relances automatiques | Devis oubliés/retards | P1 | Moyenne / élevé | Outbox, consentement | Notifications, CRM | Règles idempotentes, historique et opt-out | Conversion ; spam |
| ESIL-016 | Outbox/jobs persistants | Robustesse async | P1 | Élevée / élevé | DB schema | Services, cron | Reprise après crash sans doublon | Jobs échoués ; maintenance worker |
| ESIL-017 | Copilote IA transverse | Accès métier rapide | P1 | Élevée / très élevé | RBAC, AI Gateway | Eric, tous domaines | Réponses sourcées, actions en attente d'approbation | Succès tâches/coût ; hallucination |
| ESIL-018 | Agent commercial | Accélérer devis | P2 | Élevée / élevé | Disponibilité/pricing | Quotes, CRM, IA | Prix déterminés par moteur, envoi humain | Délai devis ; erreurs |
| ESIL-019 | Agent opérations | Coordonner préparation | P2 | Moyenne / élevé | Planning/checklists | Rentals, tasks, IA | Affectation confirmée par humain | Retards ; contexte |
| ESIL-020 | OCR contrôlé | Réduire saisie documentaire | P2 | Élevée / moyen | Storage privé, RGPD | Documents, IA | Confiance par champ et validation | Temps gagné ; faux OCR |
| ESIL-021 | Portail client étendu | Visibilité de bout en bout | P1 | Élevée / très élevé | Contrat/finance | Compte, rentals | Statuts et documents autorisés uniquement | Tickets support ; fuite |
| ESIL-022 | PWA terrain | Travail mobile | P1 | Élevée / très élevé | Checklists, QR | Mobile, stock | Scan/photo utilisable sur appareils cibles | Temps scan ; offline |
| ESIL-023 | Modèle KPI | Pilotage cohérent | P1 | Élevée / très élevé | Définitions et sources | Analytics | KPI réconciliés avec transactions | Couverture ; définitions ambiguës |
| ESIL-024 | Rentabilité parc | Décisions investissement | P2 | Élevée / élevé | Coûts, actifs | Finance, analytics | TCO par actif avec données traçables | ROI ; coûts incomplets |
| ESIL-025 | Prévision demande | Achats saisonniers | P3 | Très élevée / élevé | Historique suffisant | Analytics, IA | Backtest vs baseline et intervalles | WAPE ; faible volume |
| ESIL-026 | Prix recommandés | Optimiser revenu | P3 | Très élevée / élevé | Coûts/demande | Pricing, IA | Simulation et approbation, garde-fous | Marge/rotation ; discrimination |
| ESIL-027 | Analyse photo dommages | Accélérer inspection | P3 | Très élevée / moyen | Dataset, photos | Mobile, incidents, IA | Aucune décision automatique de facturation | Faux positifs ; litiges |
| ESIL-028 | IoT ciblé | Localiser actifs coûteux | P3 | Très élevée / variable | Business case | Assets, ingestion | Pilote ROI positif | Pertes évitées ; coût capteur |
| ESIL-029 | Documentation vivante | Réduire dérive docs | P1 | Faible / moyen | Revue repository | Docs | Capacités étiquetées livré/proposé | Docs à jour ; oubli de maintenance |

## Definition of Ready commune
- Cas métier, acteur, préconditions et règles tarifaires définis.
- Sources de données et responsabilités identifiées.
- Impact RGPD/sécurité évalué.
- Maquette/états d'erreur disponibles pour les parcours UI.
- Migration additive et plan de retour arrière documentés.
- Tests unitaires, DB, intégration et E2E définis.

## Definition of Done commune
- Permissions côté serveur et base ; aucune confiance dans le client.
- Idempotence pour toute action rejouable ou webhook.
- Audit trail pour changement sensible.
- Tests automatisés et CI verte.
- Documentation fonctionnelle/technique mise à jour.
- KPI instrumenté et alertes pertinentes.


## Complément après inspection du flux de location (02/12/2026)

Le parcours disponibilité → demande → devis → confirmation → préparation → retour a été tracé dans le code, les migrations SQL et les tests existants. Les règles constatées, les fichiers de référence et les limites de validation sont détaillés dans [14 — Validation des règles métier](14_VALIDATION_REGLES_METIER.md). Les tickets ci-dessous complètent le backlog initial ; ils ne remplacent pas les décisions métier nécessaires aux évolutions terrain.

| ID | Ticket candidat | Priorité | État de préparation | Critères d'acceptation synthétiques |
|---|---|---|---|---|
| ESIL-030 | Distinguer disponibilité vérifiée, indisponibilité et erreur | P1 | Prêt à spécifier | Erreur RPC exposée comme état inconnu, jamais comme stock disponible ; tests erreur/succès/pénurie/réponse obsolète |
| ESIL-031 | Aligner la limite API à 366 jours inclusifs | P2 | Prêt à coder | 366 jours acceptés, 367 refusés dans SQL, Zod et TypeScript |
| ESIL-032 | Rendre atomique la création initiale d'un devis | P1 | Prêt à spécifier | En-tête et lignes dans une transaction ; rollback intégral si échec ; contrôle admin |
| ESIL-033 | Tester deux confirmations concurrentes | P1 | Prêt à spécifier | Avec stock insuffisant pour les deux, une seule transaction réussit ; aucune location/ligne orpheline |
| ESIL-034 | Tester la dégressivité désactivée en base | P2 | Prêt à spécifier | Produit non dégressif facturé tous les jours ; ligne libre dégressive ; parité SQL/TypeScript/PDF |
| ESIL-035 | Spécifier préparation et retour terrain | P1 | Bloqué : décisions métier | Processus validé : picking, checklist, retour partiel, dommages, indisponibilité, preuves, rôles |

### Garde-fous de conception confirmés

- Une demande et un devis accepté ne bloquent pas le stock ; seule la confirmation administrative de la location le fait.
- Les périodes sont inclusives ; le pic de quantité engagée par jour détermine la disponibilité.
- Les statuts `confirmed`, `preparing` et `delivered` bloquent le stock ; `returned`, `closed` et `cancelled` le libèrent.
- La confirmation vérifie le stock dans une transaction et sérialise les contrôles par verrou de ligne produit.
- Aucune checklist de préparation, aucun retour partiel et aucun état dommage/maintenance n'existent actuellement : ne pas les coder avant validation du processus réel.
- Les tests du dépôt ont été lus mais non exécutés dans cet audit ; la CI et l'environnement Supabase local restent à valider avant clôture technique.
