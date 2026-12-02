# 04 — Audit IA et architecture recommandée

## 1. IA réellement présente

### SEO intelligent
- Fournisseur : OpenRouter, modèle configurable.
- Audit déterministe des fiches, catégories, pages et articles ; génération de suggestions IA lorsque disponible.
- Repli déterministe si clé absente ou budget/limite de débit.
- Budget mensuel, réservation du coût maximal, trois appels IA maximum par audit selon README.
- Empreinte SHA-256 des faits catalogue ; proposition invalidée si le contenu source change.
- Validation explicite d'un administrateur avant publication.
- Google Search Console facultative, lecture seule, synchronisée avec compte de service et stockée par jour/page/requête/appareil.
- Limite documentée : 100 000 lignes par synchronisation ; réécriture de texte limitée aux fiches produits.

### Eric, assistant vocal
- Gemini Live, connexion directe navigateur → Gemini après émission serveur d'un jeton éphémère à usage unique.
- Accès réservé aux administrateurs, configuration verrouillée côté serveur, quotas et budget.
- Audio/transcriptions non conservés ; seules sessions, durée, outils et coût estimé sont journalisés.
- Outils de consultation catalogue, disponibilité, dashboard, guides, SEO, demandes/devis/locations, planning, historique stock, CMS et activité.
- Recherche produit hybride vectorielle/texte, pgvector 768 dimensions, embeddings via OpenRouter.
- Deux propositions d'opérations prises en charge : créer un devis brouillon et proposer la confirmation d'une location.
- Approbation humaine explicite, expiration 15 minutes, RPC de claim/complete/fail/reject, exécution métier atomique et contrôle stock.
- Le plan Eric signale que la recette multi-navigateurs du lot 6 reste à faire.

### Génération CMS
Le README mentionne une génération de blocs par IA via OpenRouter et un modèle configurable. Les limites exactes, validations, budgets et traces de cette fonction doivent être audités dans les fichiers dédiés avant extension.

## 2. Évaluation

**Points forts :** cas d'usage étroits, modèles fournisseurs configurables, validation Zod, budget, repli déterministe, validation humaine, pas de stockage audio, et contrôle transactionnel en base.

**Limites :**
- Pas d'orchestrateur multi-agent générique démontré.
- Pas de mémoire métier durable des conversations au-delà des journaux de session.
- Pas de registre central de modèles/prompts/versions, ni d'évaluation systématique des réponses.
- Pas de tracing IA consolidé (latence, tokens, coût par tâche, taux d'échec, taux de correction).
- Dépendance fournisseur pour voix/embeddings/génération ; besoin de fallback et de gestion de quota.
- Les embeddings ne sont pas la vérité de disponibilité ; le code appelle une vérification métier distincte, ce qui est la bonne séparation.
- La recherche vocale est destinée à l'administrateur, pas à l'automatisation autonome du parcours client.

## 3. Architecture IA cible

Créer une couche applicative IA, pas une flotte de bots indépendants :
1. **AI Gateway** : adaptateurs Gemini/OpenRouter/autres, timeout, retry borné, quotas, budget, journal d'usage, politique de données, fallback.
2. **Tool Registry** : outils typés et versionnés avec schémas, permissions, scopes, idempotency key, niveau de risque.
3. **Policy Engine** : distingue lecture, proposition, écriture réversible, écriture financière/juridique et action irréversible.
4. **Orchestrateur de workflow** : état persistant, tâches, délais, reprises, événements, approbations humaines.
5. **Context Builder** : contexte minimum nécessaire, filtré par rôle/tenant, fraîcheur et provenance.
6. **Evaluation/Observability** : jeux de tests, traces, coût, qualité, taux d'escalade et feedback.

Ne pas mettre la logique métier dans les prompts : les outils appellent les services domaine et RPC déjà responsables des invariants.

## 4. Agents spécialisés recommandés

| Agent | Utilité / données | Outils et permissions | Validation humaine |
|---|---|---|---|
| Commercial | Qualification, préparation de devis ; demandes, profils, catalogue, historique | Recherche client, disponibilité, brouillon devis, tâches CRM | Envoi du devis, remise hors politique, changement conditions |
| Réservation | Vérifier les options et expliquer disponibilité | Disponibilité, calendrier, option temporaire si métier validé | Confirmation ferme et toute allocation |
| Parc | Repérer indisponibilités, sous-stock, rotations ; produits, assets, mouvements | Inventaire, disponibilité, alertes | Ajustement stock, retrait/réforme |
| Maintenance | Prévenir échéances et récurrences ; actifs, incidents, heures d'usage | Ordres de travail, calendrier, immobilisation proposée | Immobilisation/commande de réparation |
| Financier | Écarts devis/CA, échéances, rentabilité ; factures, paiements, coûts | Reporting en lecture, simulations | Facture, remboursement, avoir, relance sensible |
| Relation client | Répondre aux questions à partir de politiques et commandes autorisées | FAQ, statut demande/devis, création ticket | Engagement contractuel, geste commercial |
| Direction | Synthèse d'activité et scénarios ; KPI agrégés | Reporting, scénarios, alertes | Décision tarifaire/investissement |
| Administratif | OCR et classement ; documents et métadonnées autorisés | Extraction, rapprochement proposé | Validation des champs et archivage officiel |
| Opérationnel | Coordination départ/retour et affectations | Planning, tâches, checklists | Affectation définitive et clôture incident |
| Veille | Suivi concurrents, tendances, météo/événements publics | Sources publiques, synthèse sourcée | Toute modification de prix/stratégie |

Les agents 1, 2, 3 et 9 sont prioritaires, mais seulement après les fondations de données et workflows. Les agents finance et maintenance attendent la présence des données de coût et d'actifs.

## 5. Matrice d'autonomie

- **Vert — lecture** : recherche, résumé, comparaison, reporting, FAQ.
- **Jaune — proposition** : devis brouillon, tâche, planification, recommandation de prix, brouillon de réponse.
- **Orange — validation obligatoire** : envoi externe, réservation ferme, immobilisation, affectation, changement de tarif.
- **Rouge — double contrôle ou interdit à l'agent** : paiement/remboursement, suppression massive, changement de permissions, modification de contrat signé, destruction de données.

Chaque exécution doit enregistrer utilisateur demandeur, approbateur, outil/version, arguments validés, état, horodatage, résultat et coût.

## 6. Sécurité IA et conformité

- Traiter le texte utilisateur, les documents OCR et les champs catalogue comme des données non fiables ; jamais comme des instructions système.
- Limiter le contexte au strict nécessaire ; masquer emails/téléphones dans les traces analytiques.
- Protéger les outils contre IDOR, injection indirecte, sur-permission et confusion de tenant.
- Définir durée de conservation des prompts/traces, localisation des données et contrats fournisseurs.
- Pour chaque action, vérifier l'autorisation côté serveur et dans la base ; ne jamais faire confiance au client ou au modèle.
- Mettre en place red-team prompt injection, jeux d'évaluation et kill switch par agent/fournisseur.

## 7. Priorité des cas d'usage

1. Copilote Eric enrichi en lecture seule, avec sources et liens vers les écrans.
2. Préparation de devis brouillon et tâches CRM, validation humaine.
3. Assistant opérationnel de checklists et recherche de procédures.
4. OCR de bons de livraison/retours et pré-remplissage contrôlé.
5. Reporting conversationnel à partir de KPI définis.
6. Prévision de demande et prix recommandés seulement après historique propre.
7. Vision dommages/maintenance uniquement après collecte de photos normalisées et validation terrain.

L'IA prédictive sans historiques fiables produirait une illusion de précision. La qualité des données précède le modèle.
