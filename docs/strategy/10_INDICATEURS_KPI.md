# 10 — Indicateurs de pilotage

## 1. Principes
Chaque KPI doit avoir une définition, une période, un périmètre, un propriétaire et une source. Ne pas calculer des marges tant que les coûts ne sont pas collectés. Séparer montant demandé, devisé, accepté, confirmé, facturé et encaissé.

| KPI | Définition / calcul | Source nécessaire | Fréquence |
|---|---|---|---|
| Taux d'utilisation parc | Jours-unités engagés / jours-unités louables sur période × 100 | stock/actifs, engagements, immobilisations | Hebdo/mensuel |
| Taux de disponibilité | Jours-unités disponibles / jours-unités louables × 100 | disponibilité + downtime | Quotidien |
| CA par équipement | CA HT facturé attribué à l'équipement / équipement | factures et lignes ventilées | Mensuel |
| Marge par équipement | CA HT attribué − coûts directs (maintenance, transport, consommables) − amortissement proratisé | factures, coûts, actif | Mensuel/trimestriel |
| Durée moyenne location | Moyenne des jours calendaires réels entre départ et retour, avec convention définie | rentals, événements départ/retour | Mensuel |
| Conversion devis | Devis acceptés / devis envoyés arrivés à échéance ou ayant réponse × 100 ; préciser cohorte | quotes et timestamps | Hebdo/mensuel |
| Délai traitement demande | Médiane entre création demande et premier devis envoyé | quote_requests, quotes | Quotidien |
| Fidélisation | Clients avec ≥2 locations sur 12 mois / clients ayant loué sur 12 mois × 100 | compte client, rentals | Trimestriel |
| Taux de retards | Locations retournées après échéance / locations à retourner sur période × 100 | départ/retour réel et attendu | Quotidien |
| Coût maintenance | Dépenses pièces + main-d'œuvre + prestataires sur période | ordres de travail et cost entries | Mensuel |
| Temps économisé IA | Temps manuel de référence − temps assisté mesuré, par tâche et échantillon | études chronométrées | Mensuel |
| Taux automatisation | Opérations éligibles terminées sans intervention / opérations éligibles × 100 | workflow events | Mensuel |
| Coût IA par opération | Coût fournisseur total / opérations IA réussies ; publier p50/p95 | ai_runs et factures fournisseurs | Hebdo/mensuel |
| Satisfaction client | Moyenne CSAT post-interaction + taux de réponse ; NPS séparé si mesuré | enquête client | Mensuel |
| Taux de préparation conforme | Locations sans anomalie checklist au départ / locations sorties × 100 | checklists | Hebdo |
| Taux d'incident retour | Retours avec casse/manquant / retours totaux × 100 | incidents, checklists | Mensuel |
| Taux d'impayés | Montant échu non réglé / montant total échu × 100 | invoices, payments | Hebdo |
| Rotation stock | Nombre de locations par actif ou catégorie / période | rentals, assets | Mensuel |

## 2. Règles de calcul importantes

- Utiliser des jours-unités pondérés : un parc de 100 chaises ne doit pas être comparé à un projecteur unique sans normalisation.
- Exclure les périodes de maintenance de la capacité louable, mais suivre séparément le taux d'immobilisation.
- Calculer les KPI commerciaux par cohorte de devis, pas seulement sur les devis créés dans le mois.
- Utiliser le CA HT facturé pour les métriques comptables ; les demandes et devis ne sont pas du chiffre d'affaires encaissé.
- Définir les règles de prorata pour les kits et actifs composants.
- Définir précisément départ/retour réel, retard, prolongation et annulation.
- Conserver les montants en centimes et les dates en timezone métier Europe/Paris pour les événements opérationnels.

## 3. Tableau de bord par rôle

- Direction : CA facturé/encaissé, marge, utilisation, renouvellement, impayés, prévision.
- Commercial : demandes entrantes, délai de réponse, devis à relancer, taux conversion, valeur pipeline.
- Magasin : départs/retours du jour, préparation en retard, immobilisations, anomalies.
- Chauffeur : tournées, fenêtres horaires, adresses et consignes, preuves à collecter.
- Maintenance : actifs indisponibles, ordres ouverts, récurrence, coût.

## 4. Gouvernance KPI

Créer un dictionnaire versionné avec propriétaire métier, formule SQL, exclusions, fréquence, source, niveau de confiance et date de dernière validation. Toute modification de formule doit être historisée. Les dashboards doivent exposer la date de fraîcheur et les données manquantes.
