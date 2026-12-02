# 08 — Roadmap complète priorisée

## Règles de lecture
P0 = sécurité/intégrité/blocage ; P1 = valeur métier essentielle ; P2 = différenciation et productivité ; P3 = innovation exploratoire. Complexité : faible/moyenne/élevée/très élevée. Les critères d'acceptation sont vérifiables. La roadmap suppose une agence mono-dépôt au départ ; multi-tenant à arbitrer séparément.

## Phase 0 — Stabilisation et fondations

### F0-01 — Baseline qualité et CI (P0)
Description : rendre lint, typecheck, tests unitaires, build et tests DB reproductibles en CI. Problème : couverture/exécution non vérifiées et tests intégration dépendants d'un Supabase local. Valeur : livraisons sûres. Complexité moyenne ; impact très élevé. Dépendances : GitHub Actions, Supabase CLI. Modules : tests, workflows, package. Modifications : pipeline, rapports couverture, job DB isolé. Acceptation : PR bloquée si checks échouent ; test DB ne touche jamais prod. KPI : taux CI verte, durée pipeline. Risque : tests instables.

### F0-02 — Revue sécurité RLS/RPC/Storage (P0)
Description : matrice acteur/table/opération et tests négatifs. Problème : RLS est un pilier mais la couverture complète n'a pas été auditée. Valeur : confidentialité et intégrité. Complexité élevée ; impact très élevé. Dépendances : inventaire migrations. Modules : Supabase, auth, actions. Modifications : policies minimales, tests, revue SECURITY DEFINER. Acceptation : customer ne lit/écrit aucune donnée d'un autre client ; aucun accès anon aux données privées. KPI : tests d'accès négatifs réussis, incidents. Risque : régression accès.

### F0-03 — Observabilité et alertes (P1)
Description : logs corrélés, erreurs, notifications, cron, budgets IA. Problème : échecs best-effort peuvent rester invisibles. Valeur : réduire le temps de diagnostic. Complexité moyenne ; impact élevé. Dépendances : fournisseur observabilité. Modules : app, jobs, notifications, IA. Modifications : instrumentation, alertes et runbooks. Acceptation : incident simulé visible avec contexte sans PII excessive. KPI : MTTR, taux d'erreurs non détectées. Risque : coût/PII.

### F0-04 — Documentation de référence (P1)
Description : réconcilier cahier des charges, plans IA, README, migrations et architecture. Problème : documentation datée/divergente. Valeur : accélérer onboarding et décisions. Complexité faible ; impact moyen. Dépendances : audit complet. Modules : docs. Modifications : index, statuts, date, propriétaire. Acceptation : chaque capacité taguée livré/en cours/proposé. KPI : documents à jour. Risque : dérive si non gouvernée.

## Phase 1 — Excellence opérationnelle

### F1-01 — Planning opérationnel consolidé (P1)
Description : calendrier départs, retours, préparations, livraisons et retards. Problème : les statuts existent mais la coordination terrain détaillée n'est pas démontrée. Valeur : réduire oublis et conflits. Complexité moyenne ; impact très élevé. Dépendances : règles de disponibilité. Modules : rentals, stock, admin. Modifications : vues jour/semaine, filtres, alertes. Acceptation : chaque location à traiter apparaît avec prochaine action et responsable. KPI : retards, temps de préparation. Risque : surcharge d'écran.

### F1-02 — Checklist départ/retour (P1)
Description : contrôle quantités, état, accessoires, photos, horodatage et opérateur. Problème : absence de preuve opérationnelle fine. Valeur : limiter litiges/pertes. Complexité élevée ; impact très élevé. Dépendances : modèle kits/assets, Storage privé. Modules : rentals, stock, mobile. Modifications : templates de contrôle, preuves, incidents. Acceptation : impossible de clôturer un retour incomplet sans dérogation tracée. KPI : retours avec checklist, incidents. Risque : friction terrain.

### F1-03 — Inventaire hybride (P1)
Description : stock quantitatif pour masse, exemplaires sérialisés pour matériel à valeur. Problème : stock par produit ne permet pas de suivre chaque unité. Valeur : traçabilité et disponibilité précise. Complexité très élevée ; impact très élevé. Dépendances : modèle de données et import. Modules : catalogue, stock, rental. Modifications : Asset, états, emplacements, événements. Acceptation : un actif ne peut être engagé deux fois ; stock de masse reste performant. KPI : taux d'actifs identifiés, écarts inventaire. Risque : migration données.

### F1-04 — Immobilisations et maintenance simple (P1)
Description : bloquer le matériel indisponible avec motif et date de retour. Problème : maintenance non modélisée. Valeur : éviter promesse de matériel non utilisable. Complexité moyenne ; impact élevé. Dépendances : disponibilité unifiée. Modules : assets, stock, planning. Modifications : downtime, ordres simples. Acceptation : matériel immobilisé exclu du calcul sur les dates. KPI : pannes, indisponibilité. Risque : sur-blocage.

### F1-05 — Permissions et équipes (P1)
Description : rôles admin, commercial, magasin, chauffeur, direction avec permissions. Problème : rôle documenté binaire. Valeur : séparation des tâches. Complexité élevée ; impact élevé. Dépendances : matrice métier. Modules : auth, RLS, admin, audit. Modifications : RBAC et périmètre site. Acceptation : tests d'accès par rôle ; aucune permission par simple masquage UI. KPI : actions refusées/écarts. Risque : verrouillage utilisateurs.

### F1-06 — Contrat et signature (P1)
Description : contrat versionné depuis devis accepté, signature électronique et preuve. Problème : devis PDF ne vaut pas workflow contractuel signé. Valeur : sécurisation commerciale. Complexité élevée ; impact très élevé. Dépendances : règles juridiques, prestataire signature. Modules : quotes, rentals, documents. Modifications : templates, versions, événements de signature. Acceptation : document signé immuable, horodatage et identité vérifiables. KPI : contrats signés avant départ. Risque : conformité légale.

## Phase 2 — Automatisation intelligente

### F2-01 — CRM opérationnel (P1)
Description : comptes entreprises, contacts, sites, timeline, tâches et relances. Problème : historique client limité aux demandes/devis/profil. Valeur : conversion et fidélisation. Complexité élevée ; impact élevé. Dépendances : modèle client. Modules : clients, demandes, notifications. Modifications : CRM et workflow. Acceptation : activité centralisée par compte et contact. KPI : conversion devis, réachat. Risque : doublons.

### F2-02 — Relances et notifications configurables (P1)
Description : relances de devis, rappels de retour et échéances avec consentement/règles. Problème : emails transactionnels présents mais automatisation commerciale limitée. Valeur : réduire pertes de ventes et retards. Complexité moyenne ; impact élevé. Dépendances : outbox/jobs, CRM. Modules : notifications, quotes, rentals. Modifications : règles, templates, opt-out marketing. Acceptation : idempotence et historique de chaque envoi. KPI : taux réponse, devis convertis. Risque : spam.

### F2-03 — Factures, paiements et cautions (P1)
Description : documents financiers, échéances, paiement, dépôt et remboursement via prestataire. Problème : explicitement hors périmètre actuel. Valeur : encaissement et suivi. Complexité très élevée ; impact très élevé. Dépendances : validation comptable/juridique, prestataire paiement. Modules : billing, rental, customer. Modifications : ledger applicatif, webhooks idempotents, factures/avoirs. Acceptation : rapprochement exact commande/facture/paiement ; pas de double capture. KPI : DSO, impayés, paiements auto. Risque : conformité/chargebacks.

### F2-04 — Workflow durable / outbox (P1)
Description : jobs persistants pour relances, imports, embeddings, OCR et notifications. Problème : tâches after/cron susceptibles de timeout. Valeur : fiabilité. Complexité élevée ; impact élevé. Dépendances : modèle jobs et worker. Modules : services, Netlify, DB. Modifications : outbox, leases, retry, DLQ. Acceptation : reprise après redéploiement sans doublon. KPI : jobs en retard, taux succès. Risque : complexité opérationnelle.

### F2-05 — OCR documentaire contrôlé (P2)
Description : extraction de champs depuis bons/justificatifs avec validation. Problème : saisie manuelle. Valeur : gain administratif. Complexité élevée ; impact moyen/élevé. Dépendances : stockage privé, politique RGPD, workflow d'approbation. Modules : documents, CRM, rental. Modifications : pipeline OCR, confiance par champ. Acceptation : aucune donnée sensible n'est appliquée sans revue. KPI : temps de traitement, taux correction. Risque : erreur extraction.

## Phase 3 — IA avancée

### F3-01 — Copilote transversal (P1)
Description : interface conversationnelle contextualisée, outils typés, liens sources et actions proposées. Problème : Eric est aujourd'hui assistant vocal admin spécialisé. Valeur : réduire recherche/navigation. Complexité élevée ; impact très élevé. Dépendances : AI Gateway, RBAC, observabilité. Modules : Eric, tous domaines. Modifications : chat/voix, contexte, registre d'outils. Acceptation : chaque réponse métier cite sa source de données ; actions sensibles en approbation. KPI : tâches terminées, taux d'escalade, coût/tâche. Risque : hallucination/injection.

### F3-02 — Agent commercial devis (P2)
Description : proposer un devis brouillon selon besoin, stock et règles tarifaires. Problème : temps de chiffrage. Valeur : délai réponse. Complexité élevée ; impact élevé. Dépendances : catalogue complet, disponibilité, politique tarifaire. Modules : demandes, quotes, AI. Modifications : outil de simulation et justification ligne à ligne. Acceptation : prix identique au moteur métier, envoi manuel. KPI : temps devis, taux conversion. Risque : prix mal interprété.

### F3-03 — Agent opérations (P2)
Description : synthétiser tâches de préparation, retours et anomalies. Problème : coordination. Valeur : réduire oublis. Complexité moyenne ; impact élevé. Dépendances : planning, checklists. Modules : rentals, tasks, AI. Modifications : synthèse et proposition d'affectation. Acceptation : aucune affectation sans validation. KPI : tâches en retard. Risque : contexte incomplet.

### F3-04 — Prévision de demande (P3)
Description : prévision saisonnière par catégorie et période. Problème : achats et sous-stock tardifs. Valeur : capex optimisé. Complexité très élevée ; impact élevé si volume suffisant. Dépendances : historique fiable, calendrier événements, météo facultative. Modules : analytics, stock. Modifications : modèle de prévision, backtests. Acceptation : erreur mesurée vs baseline naïve, intervalles d'incertitude. KPI : WAPE, rupture. Risque : faible volume.

### F3-05 — Prix recommandés (P3)
Description : recommandations de prix selon demande, durée, disponibilité et marge. Problème : tarification uniforme. Valeur : revenu et rotation. Complexité très élevée ; impact élevé. Dépendances : coûts, données historiques, règles commerciales. Modules : pricing, analytics. Modifications : simulateur, garde-fous, approbation. Acceptation : prix jamais appliqué automatiquement au début ; audit et limites. KPI : marge/rotation. Risque : prix injuste/instable.

## Phase 4 — Expérience client premium

### F4-01 — Portail client de bout en bout (P1)
Description : suivi demande/devis/contrat/paiement/livraison/retour. Problème : visibilité client limitée. Valeur : baisse appels et confiance. Complexité élevée ; impact très élevé. Dépendances : contrats, finance, états. Modules : compte, rental, documents. Modifications : timeline et notifications. Acceptation : statut cohérent avec back-office. KPI : contacts support, satisfaction. Risque : fuite données.

### F4-02 — UX mobile terrain (P1)
Description : PWA responsive, scan QR, photos, checklists, mode hors-ligne ciblé. Problème : administration pas conçue comme outil terrain. Valeur : rapidité et preuve. Complexité élevée ; impact très élevé. Dépendances : checklists/assets. Modules : mobile, stock, rental. Modifications : parcours mobile-first. Acceptation : tests appareils réels, synchronisation sans doublon. KPI : temps check-in/out. Risque : synchronisation offline.

## Phase 5 — Entreprise pilotée par la donnée

### F5-01 — KPI et modèle analytique (P1)
Description : définitions partagées, snapshots, dashboards. Problème : absence de preuve de coût complet et métriques cohérentes. Valeur : décision. Complexité élevée ; impact très élevé. Dépendances : finance, asset, event tracking. Modules : analytics. Modifications : vues agrégées, exports. Acceptation : chaque KPI documenté et réconcilié. KPI : couverture KPI, écarts. Risque : mauvaise définition.

### F5-02 — Rentabilité et renouvellement parc (P2)
Description : calcul TCO, ROI, utilisation et recommandation d'achat/réforme. Problème : coût par équipement absent. Valeur : allocation du capital. Complexité élevée ; impact élevé. Dépendances : coûts et actifs. Modules : finance, assets, analytics. Modifications : coût complet, amortissement. Acceptation : réconciliation finance. KPI : ROI, utilisation. Risque : données de coûts incomplètes.

## Phase 6 — Innovation et leadership

### F6-01 — Vision assistée des dommages (P3)
Description : comparaison photo avant/après et signalement d'anomalies, jamais décision de facturation automatique. Problème : litiges retour. Valeur : accélérer inspection. Complexité très élevée ; impact moyen/élevé. Dépendances : photos normalisées, consentement, dataset validé. Modules : mobile, incidents, AI. Modifications : vision, revue humaine. Acceptation : mesure faux positifs/négatifs par type d'actif. KPI : temps inspection, litiges. Risque : biais et fausses alertes.

### F6-02 — IoT / télémétrie ciblée (P3)
Description : capteurs sur actifs coûteux/transportables seulement. Problème : perte/localisation et usage inconnu. Valeur : sécurité et maintenance. Complexité très élevée ; impact variable. Dépendances : ROI, réseau, autonomie batterie, consentement. Modules : assets, events. Modifications : ingestion IoT et règles d'alerte. Acceptation : pilote démontrant économies > coût total. KPI : pertes évitées, disponibilité. Risque : coût matériel et vie privée.

## Ordre critique

CI/sécurité/observabilité → planning et checklists → inventaire hybride/maintenance → permissions → contrats → CRM/workflows → finance → copilote → portail/PWA → KPI/prévisions → vision/IoT. Les phases peuvent se chevaucher, mais les dépendances métier ne doivent pas être inversées.
