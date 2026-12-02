# 11 — Risques et dépendances

| ID | Risque | Probabilité / impact | Signaux | Prévention / réponse | Dépendances |
|---|---|---|---|---|---|
| R-01 | Double engagement stock ou disponibilité fausse | Moyenne / critique | Conflits, correction manuelle | Tests concurrence, fonction unique, locks, buffer/maintenance | Moteur disponibilité |
| R-02 | Accès indu via RLS/RPC | Moyenne / critique | Données inter-clients visibles | Revue policies, tests négatifs, minimisation service-role | Auth/RLS |
| R-03 | Données parc insuffisantes | Élevée / élevée | Écarts inventaire, équipements non identifiés | Inventaire progressif, modèle hybride | Métier / actifs |
| R-04 | IA hallucine ou est prompt-injectée | Élevée / élevée | Proposition erronée | Tools typés, policy engine, sources, approval, kill switch | AI Gateway |
| R-05 | IA engage une action sensible | Moyenne / critique | Action non autorisée | Human approval, double contrôle, idempotence | RBAC/workflows |
| R-06 | Coût fournisseur IA incontrôlé | Moyenne / élevée | Budget dépassé | Budgets par tâche, limites tokens, quotas, alertes | AI Gateway |
| R-07 | Dépendance Gemini/OpenRouter | Moyenne / élevée | Pannes/quota/changement modèle | Abstraction provider, fallback déterministe, tests | Fournisseurs |
| R-08 | Jobs perdus après timeout/redeploy | Moyenne / élevée | Runs bloqués | Outbox persistante, leases, retries, DLQ | Worker |
| R-09 | Paiement/signature non conforme | Moyenne / critique | Litige/échec webhook | Prestataire reconnu, revue juridique/comptable, sandbox | Finance |
| R-10 | RGPD et conservation documentaire | Moyenne / élevée | Données gardées trop longtemps | Registre, DPA, minimisation, rétention, droits | DPO/conseil |
| R-11 | Migration de données parc/CRM | Élevée / élevée | doublons et écarts | dry-run, mapping, reconciliation, rollback | Inventaire |
| R-12 | Documentation dérive | Élevée / moyenne | README et code divergents | CI doc, propriétaire et date | Gouvernance |
| R-13 | UX terrain trop complexe | Moyenne / élevée | Checklists non remplies | Co-conception, tests sur dépôt, étapes minimales | Équipes |
| R-14 | Multi-tenant introduit prématurément | Moyenne / élevée | complexité RLS, données partagées | Décision stratégique avant architecture SaaS | Direction |
| R-15 | KPI trompeurs | Élevée / élevée | marges négatives/incohérentes | dictionnaire, réconciliation finance | Comptabilité |

## Dépendances critiques

1. **Disponibilité** dépend des règles opérationnelles validées : horaires, buffers, transport, nettoyage, maintenance, option temporaire.
2. **Actifs sérialisés** dépendent de l'inventaire physique et d'un arbitrage entre stock de masse, actifs et kits.
3. **Contrats et paiements** dépendent du cadre juridique, comptable, TVA, PSP et politique de caution.
4. **Permissions** dépendent de la définition réelle des rôles et responsabilités.
5. **Automatisations** dépendent d'une file persistante et d'un journal d'événements.
6. **IA prédictive** dépend d'un historique exploitable et de KPI stables.
7. **Portail client** dépend de statuts fiables, documents versionnés et permissions.
8. **Multi-tenant** dépend d'une décision de commercialisation SaaS, pas d'une anticipation technique abstraite.

## Principes de gestion des risques

- Aucun déploiement de migration sans backup et plan de restauration vérifié.
- Aucun test d'intégration destructif sur une base partagée.
- Toute opération financière ou contractuelle doit être idempotente et auditée.
- Toute automatisation externe doit prévoir échec, retry, opt-out et mécanisme de désactivation.
- Tout modèle prédictif doit être comparé à une baseline simple et afficher son incertitude.
