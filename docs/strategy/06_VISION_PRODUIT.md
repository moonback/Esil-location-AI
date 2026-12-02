# 06 — Vision produit à 3–5 ans

## Ambition

Faire d'ESIL-LOCATION le système d'exploitation quotidien d'une agence de location événementielle : un référentiel unique des clients, du matériel, des engagements, des opérations et des résultats financiers, assisté par une IA explicable et contrôlée.

## Promesse par utilisateur

- **Dirigeant** : savoir ce qui est rentable, ce qui bloque, ce qui doit être acheté/entretenu et quelles décisions requièrent son attention.
- **Commercial** : répondre vite, produire des devis cohérents, relancer au bon moment et reconnaître les clients récurrents.
- **Magasinier / préparateur** : savoir quoi préparer, où le trouver, dans quel état et pour quelle échéance.
- **Chauffeur / terrain** : disposer d'une tournée, d'une checklist, des consignes d'accès et d'une preuve de remise/retour.
- **Client** : comprendre le devis, suivre la préparation, signer et régler selon les règles de l'entreprise.
- **Administrateur** : déléguer des tâches répétitives à des assistants qui respectent permissions, règles et validations.

## Principes non négociables

1. Le système de stock et les règles métier déterministes restent la source de vérité.
2. L'IA propose et explique ; elle n'invente jamais une disponibilité, un prix ou une condition.
3. Une action sensible est autorisée par le serveur, enregistrée et réversible quand possible.
4. Une donnée doit avoir un propriétaire, une provenance, une fraîcheur et une politique de conservation.
5. L'expérience mobile terrain est une interface de production, pas une version dégradée du back-office.
6. Le produit doit rester utilisable même si un fournisseur IA est indisponible.
7. L'architecture progresse par modules ; pas de microservices prématurés.

## Piliers produit

### 1. Rental Core
Catalogue, tarifs, demandes, devis versionnés, réservation, contrat, facturation, paiements, retours, incidents et annulation.

### 2. Fleet Operations
Stock de masse et actifs sérialisés, kits, emplacements, QR, check-in/out, inspection, immobilisation, maintenance et disponibilité réaliste.

### 3. Customer & Revenue
Comptes particuliers/entreprises, contacts, historique, pipeline, relances, tarifs négociés, fidélité, factures, paiements et export comptable.

### 4. Workbench terrain
Planning, tâches, tournées, checklists, preuves photo, signature, mode réseau dégradé et synchronisation.

### 5. Intelligence Layer
Copilote, outils versionnés, agents spécialisés, orchestration persistante, recherche documentaire/catalogue, reporting conversationnel, prévisions et recommandations.

### 6. Management Cockpit
KPI opérationnels et financiers, alertes, tendances, prévision de charge, renouvellement du parc et simulations.

## Expérience cible

Un tableau de bord par rôle, organisé autour de « À faire aujourd'hui », « Risques », « Disponibilités » et « Décisions ». Chaque objet métier présente une timeline, un statut explicite, les prochaines actions possibles et l'historique. Le copilote est contextuel, mais ne remplace jamais la navigation ni les formulaires structurés pour les opérations à forte conséquence.

## Trajectoire de maturité

- **0–12 mois** : fiabilité du cœur métier, inventaire hybride, préparation/retour, contrats et finance de base, permissions, CI/observabilité.
- **12–24 mois** : CRM, portail client, workflows, mobile terrain, OCR contrôlé, reporting fiable.
- **24–36 mois** : copilote outillé, agents de processus avec approbation, prévisions simples.
- **36–60 mois** : optimisation de parc et prix basée sur données historiques, maintenance prédictive si télémétrie suffisante, multi-dépôt/multi-tenant si stratégie validée.

## Ce que le produit ne doit pas devenir

- Un ERP monolithique qui tente de couvrir toute la comptabilité et toute la logistique sans partenaire.
- Une plateforme d'agents autonomes qui peut engager du stock ou de l'argent sans contrôle.
- Un entrepôt de données coûteux avant d'avoir des définitions KPI et une qualité de données suffisantes.
- Une application mobile native avant validation d'une PWA terrain.
- Une architecture distribuée complexe pour une agence mono-site.
