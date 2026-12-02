# 15 — Spécifications techniques des tickets Claude Code

**Référence de code inspectée :** `main` au commit `f79f3c1ea85e14e3f8f39fb6d75fb36374db2cc8`.  
**Branche documentaire :** `docs/audit-strategique-global`.  
**But :** fournir à Claude Code des consignes bornées, des invariants métier et des critères de tests pour les corrections techniques identifiées.  
**Règle absolue :** ne pas modifier la logique métier de réservation ou de remise en stock au titre de ces tickets.

Référence métier : [14_VALIDATION_REGLES_METIER.md](14_VALIDATION_REGLES_METIER.md).

## Convention commune à tous les tickets

### Contraintes de travail
- Travailler sur une branche dédiée à partir de la branche de travail indiquée par le mainteneur ; ne jamais pousser sur `main`.
- Avant toute modification, vérifier le statut Git et la branche courante ; ne pas écraser les changements non commités.
- Ne pas ajouter de dépendance sans nécessité démontrée.
- Ne pas modifier le schéma métier au-delà de ce qui est explicitement requis par le ticket.
- Respecter les conventions existantes Next.js, TypeScript, Zod, Supabase et Vitest.
- Les erreurs SQL doivent rester explicites et exploitables ; ne pas convertir une erreur en résultat métier positif.
- Ajouter ou mettre à jour les tests automatisés ; ne pas déclarer un test exécuté s'il ne l'a pas été.
- À la fin, fournir les fichiers modifiés, les tests exécutés et leurs résultats, les migrations éventuelles et les limites restantes.

### Invariants métier non négociables
1. Les dates de location sont inclusives.
2. La limite métier est de 366 jours inclusifs.
3. Une demande de devis et un devis accepté ne réservent pas le stock.
4. La location est engagée uniquement à la confirmation administrative.
5. Les statuts `confirmed`, `preparing`, `delivered` consomment la disponibilité.
6. Les statuts `returned`, `closed`, `cancelled` libèrent la disponibilité.
7. Le calcul du stock se fait au pic quotidien des quantités engagées, pas à la somme de toutes les locations sur toute la période.
8. Le contrôle final de stock est transactionnel en base. Le navigateur n'est jamais source de vérité.
9. Les prix et les quantités sont relus/validés côté serveur et SQL.
10. Aucun ticket de ce document ne doit introduire de pré-réservation, buffer de retour, retour partiel, maintenance ou suivi sérialisé.

---

## ESIL-030 — Distinguer disponibilité vérifiée, indisponibilité et erreur

<badge color="success">Prêt à spécifier</badge>

### Problème observé
- `src/app/actions/cart.ts:getAvailability` retourne `{}` quand le RPC échoue.
- `src/components/cart/cart-view.tsx:useAvailability` traite le résultat comme une simple map de disponibilités.
- Une map vide ne permet pas de distinguer « aucun conflit » de « vérification impossible ».
- Le panier calcule `shortages` seulement si la map est truthy ; une map vide ne signale donc aucune pénurie.
- L'envoi de demande reste permis, ce qui est la règle métier voulue, mais l'interface ne doit pas présenter une vérification échouée comme une disponibilité vérifiée.

### Résultat attendu
Introduire un résultat discriminé explicite pour l'appel de disponibilité, par exemple :
- `status: "success"` avec une map par identifiant produit ;
- `status: "error"` avec un message utilisateur sûr et, si nécessaire, un détail technique non exposé au client.

Le nom et la forme définitifs peuvent suivre les types d'action déjà présents dans le projet. Ne pas exposer les détails SQL bruts.

### Fichiers à examiner
- `src/app/actions/cart.ts`
- `src/app/(site)/panier/cart-view.tsx`
- `src/components/cart/use-cart.ts` uniquement si un état partagé est réellement nécessaire.
- Tests unitaires ou composants existants liés au panier ; ajouter le test au bon niveau.

### Comportement attendu
1. Entrées invalides : résultat contrôlé, sans appel RPC.
2. Succès RPC : map contenant les disponibilités renvoyées pour les produits.
3. Erreur RPC ou données absentes/malformées : état `error`, jamais map vide présentée comme résultat valide.
4. Chargement : ne pas afficher temporairement « disponible » tant que le résultat correspondant aux dates et aux produits n'est pas reçu.
5. Réponse obsolète : une réponse pour une ancienne période ou une ancienne liste d'articles ne doit pas écraser le résultat courant.
6. Erreur de vérification : afficher une information explicite du type « disponibilité non vérifiée » ; conserver la règle actuelle autorisant l'envoi de demande, avec le rappel que la disponibilité sera confirmée par l'équipe.
7. L'interface ne doit pas inventer une quantité disponible quand un produit est absent de la réponse.

### Critères d'acceptation
- [ ] Les états chargement, succès, indisponibilité et erreur sont différenciés.
- [ ] Une erreur RPC ne conduit jamais à un message implicite de disponibilité confirmée.
- [ ] Une réponse ancienne ne remplace pas l'état des dates courantes.
- [ ] Une disponibilité nulle est distincte d'une erreur.
- [ ] La demande de devis reste soumise au contrôle serveur existant ; aucune réservation n'est créée.
- [ ] Les tests couvrent succès, quantité disponible insuffisante, zéro disponible, erreur RPC, résultat incomplet et changement de période pendant une requête.
- [ ] Aucun changement de comportement du RPC de réservation ou de confirmation.

### Hors périmètre
- Bloquer l'envoi de demande si la disponibilité est inconnue.
- Créer une réservation temporaire.
- Modifier la formule de disponibilité.

---

## ESIL-031 — Aligner la limite API à 366 jours inclusifs

<badge color="success">Prêt à coder</badge>

### Problème observé
- `src/lib/pricing.ts:rentalDays` calcule `differenceInCalendarDays(end, start) + 1` et accepte au plus 366 jours.
- Le RPC de soumission de demande calcule également `p_end_date - p_start_date + 1` et refuse au-delà de 366.
- Le RPC `public.product_availability` dans `supabase/migrations/20261130000004_rpc.sql` teste actuellement `p_end - p_start > 366`. Comme les deux bornes sont inclusives, une différence de 366 représente 367 jours et passe à tort.

### Modification attendue
Aligner le RPC disponibilité sur la règle inclusive. Le test doit porter sur le nombre de jours inclusifs ou sur une différence maximale de 365 jours. Choisir la forme la plus lisible et la moins ambiguë.

### Fichiers à examiner
- Migration source de la fonction `product_availability` : `supabase/migrations/20261130000004_rpc.sql`.
- Migrations ultérieures qui redéfiniraient cette fonction : rechercher toutes les occurrences avant de choisir la migration corrective.
- `src/lib/pricing.ts`.
- `src/lib/validation.ts`.
- `tests/unit/pricing.test.ts`.
- `tests/integration/database.test.ts`.

### Critères d'acceptation
- [ ] Une période d'un seul jour est valide.
- [ ] Une période de 366 jours inclusifs est valide.
- [ ] Une période de 367 jours inclusifs est refusée par le RPC.
- [ ] Une date de fin antérieure à la date de début est refusée.
- [ ] Les bornes nulles sont refusées.
- [ ] Le comportement du RPC est cohérent avec la validation TypeScript et la soumission de demande.
- [ ] La migration est additive et ne réécrit pas les données.
- [ ] Tests unitaires et intégration DB ajoutés.

### Attention migration
Ne pas éditer une migration déjà appliquée sur des environnements partagés. Créer une nouvelle migration corrective qui redéfinit la fonction, après avoir vérifié l'ordre et les éventuelles redéfinitions ultérieures.

---

## ESIL-032 — Rendre atomique la création initiale d'un devis

<badge color="success">Prêt à spécifier</badge>

### Problème observé
Dans `src/app/actions/admin-ops.ts:createQuoteFromRequest` :
1. l'en-tête du devis est inséré dans `quotes` ;
2. les lignes sont insérées dans `quote_items_pricing` dans une requête distincte ;
3. si l'insertion des lignes échoue, l'action retourne une erreur mais le devis vide déjà créé subsiste.

À distinguer de `save_quote`, déjà implémenté comme RPC transactionnel dans `supabase/migrations/20261130000007_save_quote.sql`.

### Résultat attendu
Créer le devis et ses lignes initiales dans une seule transaction PostgreSQL. Une erreur sur l'en-tête, une ligne, le trigger de calcul ou une contrainte doit annuler l'ensemble.

### Fichiers à examiner
- `src/app/actions/admin-ops.ts:createQuoteFromRequest`
- `supabase/migrations/20261130000007_save_quote.sql` comme modèle de transaction et de contrôle administrateur.
- `supabase/migrations/20261130000004_rpc.sql` pour les fonctions RPC et privilèges.
- Types Supabase générés.
- Tests d'intégration de gestion des devis.

### Conception attendue
- RPC dédié à la création initiale, ou extension soigneusement justifiée d'un RPC existant.
- L'identité de l'administrateur doit être vérifiée en base via le mécanisme existant (`private.is_admin()`) ; ne pas faire confiance à un identifiant admin fourni par le navigateur.
- La fonction doit relire la demande et ses lignes depuis la base, plutôt que recevoir du client des prix, quantités, dates ou libellés faisant autorité.
- Les paramètres par défaut du devis doivent rester ceux actuellement appliqués : validité, frais de livraison selon le mode de livraison, conditions par défaut, utilisateur créateur.
- Conserver l'ordre des lignes.
- Si la demande est introuvable ou ne contient aucune ligne, conserver un comportement explicite et cohérent avec le flux actuel.
- L'action TypeScript appelle le RPC puis conserve revalidation et redirection existantes.
- Les permissions EXECUTE doivent être restreintes comme les autres RPC admin.

### Critères d'acceptation
- [ ] Un devis et toutes ses lignes sont créés atomiquement.
- [ ] Une erreur forcée pendant l'insertion d'une ligne annule aussi l'en-tête.
- [ ] Les prix unitaires et quantités proviennent des lignes de demande en base.
- [ ] Les paramètres par défaut du devis sont inchangés.
- [ ] Un utilisateur non administrateur ne peut pas appeler le RPC.
- [ ] Le chemin de redirection admin reste fonctionnel.
- [ ] Tests nominal, demande absente, demande sans ligne, erreur/rollback et permissions.
- [ ] Pas de modification du comportement de `save_quote`.

### Hors périmètre
- Recalculer les prix historiques de la demande.
- Changer les règles de tarification.
- Bloquer du stock au moment de créer le devis.

---

## ESIL-033 — Éprouver la concurrence des confirmations

<badge color="success">Prêt à spécifier</badge>

### Problème à couvrir
Le code SQL confirme une location dans `public.confirm_rental`, verrouille le devis, puis insère les lignes de location. Les triggers de lignes verrouillent les produits dans l'ordre des identifiants et vérifient le stock engagé. Les tests existants couvrent des confirmations successives et le rollback d'un conflit, mais pas une course réelle entre deux transactions.

### Résultat attendu
Un test d'intégration déterministe qui démontre que deux devis acceptés concurrents ne peuvent pas consommer plus que le stock disponible.

### Fichiers à examiner
- `supabase/migrations/20261130000004_rpc.sql`
- Migration définissant `private.peak_engaged` et les triggers de verrouillage/validation des lignes de location.
- `tests/integration/database.test.ts`
- `tests/integration/helpers.ts` et configuration Vitest.

### Scénario principal
1. Créer un produit avec un stock connu, par exemple 5.
2. Créer deux devis acceptés sur des périodes qui se chevauchent.
3. Chaque devis demande une quantité de 3 du même produit.
4. Lancer les deux appels `confirm_rental` en concurrence réelle, avec deux transactions/sessions DB indépendantes.
5. Attendre les deux résultats.
6. Vérifier qu'exactement un appel réussit et que l'autre échoue avec le conflit de stock attendu.
7. Vérifier qu'une seule location et ses lignes existent et que la disponibilité restante est cohérente.

### Critères d'acceptation
- [ ] Les deux appels sont réellement concurrents, pas deux appels simplement placés dans un `Promise.all` si le client ou le pool les sérialise.
- [ ] L'infrastructure de test utilise deux connexions/transactions indépendantes.
- [ ] Une seule confirmation réussit.
- [ ] L'autre échoue sans laisser de location ou de ligne partielle.
- [ ] La quantité engagée ne dépasse jamais le stock.
- [ ] Le test est reproductible et ne dépend pas d'un délai arbitraire fragile.
- [ ] Les tests existants de périodes adjacentes, pic quotidien, annulation et retour restent verts.

### Consigne importante
Ne modifier les triggers de production que si le test met en évidence un défaut concret. Si le test révèle un problème de concurrence, documenter d'abord le scénario SQL exact et proposer une correction minimale avec test de non-régression. Ne pas remplacer le verrouillage actuel par une logique côté application.

---

## ESIL-034 — Couvrir la dégressivité désactivée côté base

<badge color="success">Prêt à spécifier</badge>

### Problème observé
- La grille de durée est définie par `private.billed_days` (migration 029).
- La migration 030 ajoute `products.degressive_pricing` et adapte le trigger `private.set_billed_days`.
- Le calcul TypeScript correspondant existe dans `src/lib/pricing.ts:lineBilledDays`.
- Le test d'intégration vérifie le calcul dégressif par défaut, mais le cas `degressive_pricing = false` n'a pas été repéré dans les tests lus.

### Résultat attendu
Ajouter des tests de parité entre calcul TypeScript et colonnes générées en base, sans modifier la règle tarifaire existante.

### Fichiers à examiner
- `supabase/migrations/20261201000029_duration_pricing.sql`
- `supabase/migrations/20261201000030_product_degressive_pricing.sql`
- `src/lib/pricing.ts`
- `tests/unit/pricing.test.ts`
- `tests/integration/database.test.ts`
- `src/lib/pdf/quote-pdf.ts` et composants d'affichage des lignes de devis.

### Cas obligatoires
1. Produit dégressif : jours facturés issus de la grille globale.
2. Produit non dégressif : jours facturés égaux aux jours calendaires.
3. Ligne libre de devis (`product_id = null`) : suit la grille globale.
4. Modification du nombre de jours : recalcule les jours facturés.
5. Modification du produit d'une ligne : applique la politique du nouveau produit.
6. Modification ultérieure de la grille : les lignes déjà persistées conservent leurs jours facturés, sauf modification de leurs jours/produit qui déclenche le calcul prévu par le trigger.
7. Valeurs et arrondis : total SQL et fonctions TypeScript identiques en centimes.

### Critères d'acceptation
- [ ] Tests unitaires de `billedDays`, `lineBilledDays` et `lineTotalCents` couvrent le cas dégressivité désactivée.
- [ ] Test DB vérifie `billed_days` et `line_total_cents` pour les produits dégressifs et non dégressifs.
- [ ] Test DB couvre les lignes libres.
- [ ] Le total affiché/exporté reste cohérent avec le total enregistré en base.
- [ ] Aucun changement du coefficient par défaut ni de la formule de prolongement de grille.
- [ ] Aucun changement rétroactif des devis déjà émis.

### Hors périmètre
- Nouvelle stratégie tarifaire.
- Modification de la grille de durée par défaut.
- Recalcul massif des devis historiques.

---

## ESIL-035 — Spécifier préparation et retour terrain

<badge color="warning">Bloqué — décision métier requise</badge>

Ce sujet ne doit pas être envoyé à Claude Code comme demande d'implémentation avant validation par le responsable opérationnel.

### Questions à trancher
- Préparation obligatoire ou facultative avant livraison ?
- Checklist par produit, par location ou par catégorie ?
- Gestion des accessoires et des quantités réellement préparées ?
- Livraison et retrait : preuve de remise, signature, photos, identité de l'opérateur ?
- Retour complet seulement ou retours partiels possibles ?
- À quel moment précis les quantités retournées redeviennent-elles disponibles ?
- Gestion des éléments endommagés, manquants, sales, en maintenance ou en quarantaine ?
- Suivi par quantité ou par unité sérialisée/QR pour certaines familles ?
- Qui peut déroger à une checklist ou libérer un article de quarantaine ?
- Quels événements et preuves doivent être conservés dans l'audit trail ?

### Livrable métier requis
Une procédure approuvée avec diagramme de statuts, rôles, règles de disponibilité, règles d'exception et exemples concrets. Seulement ensuite, créer les tickets de schéma, RPC, UI et tests.

---

## Ordre de réalisation recommandé

1. **ESIL-030** — corriger l'ambiguïté d'affichage de disponibilité ; faible risque métier.
2. **ESIL-031** — corriger la limite inclusive de l'API.
3. **ESIL-032** — garantir l'atomicité de création de devis.
4. **ESIL-033** — éprouver le contrôle de concurrence ; corriger uniquement si le test prouve un défaut.
5. **ESIL-034** — compléter la couverture de la règle de tarification existante.
6. **ESIL-035** — attendre les décisions métier, puis découper en tickets d'implémentation.

## Constats d'implémentation (ESIL-030 à ESIL-034)

- **ESIL-030** — Le problème réel était inverse de l'hypothèse : `{}` étant truthy, une erreur RPC signalait dans le panier *tous* les articles en pénurie (`?? 0`), et la fiche produit affichait « Indisponible » en désactivant l'ajout. Désormais `getAvailability` renvoie `ActionResult` et l'interface affiche « Disponibilité non vérifiée » sans bloquer la demande. Le hook partagé n'est pas rendu dans les tests (pas de jsdom) ; sa logique pure est testée.
- **ESIL-031** — Migration `20261202000040` : `p_end - p_start + 1 > 366`. Côté TypeScript, la règle était déjà correcte.
- **ESIL-032** — RPC `create_quote_from_request` (migration `20261202000041`), sans les gardes `ACTIVE_QUOTE_EXISTS` / `REQUEST_NOT_ELIGIBLE` d'`eric_create_quote_draft` afin de ne pas changer le flux admin. Ordre des lignes : l'ordre de stockage des lignes de demande est conservé ; mais `submit_quote_request` regroupe le panier (`GROUP BY`), donc cet ordre n'est pas celui du panier — limite préexistante, hors périmètre. `valid_until` utilise `current_date` (UTC) comme `eric_create_quote_draft`, au lieu de la date locale du serveur.
- **ESIL-033** — Test de concurrence réelle (deux sessions Postgres, attente du verrou observée dans `pg_stat_activity`) : une seule confirmation passe, l'autre échoue en `STOCK_CONFLICT` sans ligne partielle. Aucun défaut ; triggers inchangés. Ajout de la devDependency `pg` pour ces sessions directes.
- **ESIL-034** — Parité SQL/TypeScript couverte (dégressif, non dégressif, ligne libre, changement de jours/produit/grille, centimes). Le test `save_quote` existant attendait un total sans grille (7000) : corrigé à 6000.

## Définition de terminé pour chaque ticket
- Les invariants de la section commune sont respectés.
- Le diff reste dans le périmètre annoncé.
- Tests ciblés exécutés et résultats rapportés.
- Tests pertinents de non-régression exécutés.
- Migration testée sur une base locale neuve et, si applicable, sur une base déjà migrée.
- Aucun changement accidentel sur `main`.
- Documentation du ticket mise à jour si une règle observée diffère de l'hypothèse initiale.
