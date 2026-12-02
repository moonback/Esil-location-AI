# 12 — Plan d'exécution concret

## Préambule

Ce plan est une séquence de transformation, pas une autorisation de modifier le code pendant l'audit. Les 90 jours sont à compter du lancement opérationnel après validation dirigeant. Les durées sont indicatives et supposent une petite équipe produit/technique.

## Jours 1–15 : sécuriser et mesurer

- Finaliser l'inventaire des fichiers et des migrations ; lever les écarts de documentation.
- Exécuter lint, typecheck, tests unitaires, build et intégration sur Supabase local.
- Produire matrice RLS/Storage/RPC et tests négatifs.
- Vérifier les secrets et la configuration réelle des environnements.
- Instrumenter les erreurs critiques : demandes, devis, confirmation location, emails, SEO, Eric.
- Définir les rôles métiers et les décisions de parc.
**Livrables :** baseline CI, rapport sécurité, runbooks, liste de bugs priorisés.
**Gate :** aucune évolution majeure avant validation des risques critiques.

## Jours 16–30 : cadrer l'excellence opérationnelle

- Ateliers avec commerciaux, préparateurs, chauffeurs et direction.
- Cartographier le flux réel : demande → devis → acceptation → confirmation → préparation → départ → retour → remise en stock.
- Formaliser buffers, heures, kits, accessoires, état, incidents et maintenance.
- Prototyper planning jour/semaine et checklist départ/retour.
- Faire l'inventaire physique pilote sur une famille à forte valeur.
**Livrables :** BPMN simplifié, dictionnaire de données, maquettes, règles métier validées.
**Gate :** validation du modèle stock hybride et des règles disponibilité.

## Jours 31–60 : première tranche opérationnelle

- Implémenter planning consolidé.
- Implémenter checklist départ/retour et preuve photo.
- Ajouter immobilisation simple.
- Ajouter permissions minimales pour les nouveaux rôles, avec tests RLS.
- Mettre en place outbox/jobs pour emails et événements opérationnels si la baseline révèle des risques.
- Piloter sur un sous-ensemble de matériel et de locations.
**Livrables :** tranche utilisable en staging, guide opérateur, rapport de recette.
**Gate :** zéro régression sur calculs de disponibilité et confirmation.

## Jours 61–90 : traçabilité et trajectoire finance/CRM

- Pilote d'actifs sérialisés et QR codes pour équipements à valeur.
- Finaliser le parcours contrat et recueillir avis juridique sur signature électronique.
- Spécifier factures, cautions, paiements et export comptable avec le cabinet.
- Définir CRM comptes/contacts/sites et relances.
- Définir dictionnaire KPI et tableau de bord opérationnel initial.
- Construire le premier copilote IA en lecture seule sur les outils existants, instrumenté et évalué.
**Livrables :** bilan pilote, backlog chiffré, architecture validée, business case finance/CRM.
**Gate :** aucun agent écrivant ou prévisionnel en production sans résultats d'évaluation et gouvernance.

## Indicateurs à 90 jours

- CI exécutée sur 100 % des PR.
- Matrice de permissions couvrant 100 % des tables et actions critiques.
- Parc pilote inventorié avec taux de correspondance mesuré.
- Au moins 90 % des départs/retours du pilote accompagnés d'une checklist (cible à ajuster après mesure initiale).
- Temps médian de préparation mesuré avant/après.
- Taux d'échec notifications/jobs visible.
- Dictionnaire des KPI approuvé par direction.
- Copilote lecture seule : taux de réponses sourcées et coût par tâche suivis.

## Gouvernance

- Revue hebdomadaire : risques, bugs, métriques, décisions bloquantes.
- Démo bimensuelle aux utilisateurs terrain.
- Comité mensuel : budget, ROI, conformité et priorités.
- Une évolution ne passe en production qu'avec tests, migration forward-only, documentation, monitoring et procédure de retour arrière.

## Ce qu'il ne faut pas faire pendant les 90 jours

- Réécrire l'application.
- Créer dix agents autonomes.
- Lancer une tarification dynamique sans historique et coûts.
- Acheter des capteurs IoT avant un pilote ROI.
- Transformer le produit en SaaS multi-tenant sans décision commerciale.
- Déployer paiement/facturation sans cadrage comptable et juridique.
