# 14 — Validation du domaine disponibilité, réservation, préparation et retour

**Périmètre vérifié :** parcours panier → demande de devis → devis → confirmation de location → préparation → livraison → retour → clôture, dans le code applicatif, les migrations SQL et les tests existants.  
**Référence de code :** branche `main`, commit `f79f3c1ea85e14e3f8f39fb6d75fb36374db2cc8`. La branche documentaire `docs/audit-strategique-global` est basée sur ce même commit (0 commit de retard).  
**Nature de la validation :** lecture statique croisée. Les tests n'ont pas été exécutés dans un environnement Supabase isolé ; aucune validation runtime ou recette métier utilisateur n'est revendiquée.

## 1. Synthèse exécutive

Le cœur du modèle de location est déjà présent et les invariants de stock les plus importants sont appliqués en base : dates inclusives, calcul du pic journalier, confirmation transactionnelle, verrouillage des produits et refus d'un surbooking. Les demandes de devis ne bloquent volontairement pas le stock. Une location confirmée, en préparation ou livrée bloque le stock ; une location retournée, clôturée ou annulée le libère.

Le modèle est cependant un **workflow quantitatif simple**, pas encore un système complet de préparation/retour de parc. Il n'existe pas de preuve structurée de picking, de contrôle de départ, de retour partiel, de casse/perte, de quarantaine ou de remise en état. Les notes libres et les horodatages de statut ne remplacent pas ces contrôles.

### Décisions de cadrage à ne pas supposer

1. Une demande de devis est une intention commerciale, pas une réservation ferme.
2. L'acceptation du devis ne bloque pas le stock ; la confirmation administrative de la location le bloque.
3. Les dates de location sont inclusives : le dernier jour est encore engagé.
4. Le stock est un nombre d'unités par produit, pas un inventaire d'unités sérialisées.
5. Le passage à « retournée » signifie le retour complet de toutes les quantités ; aucun retour partiel n'est modélisé.
6. La préparation n'a pas de checklist bloquante et la livraison peut être enregistrée directement depuis « confirmée ».

Ces règles doivent être confirmées par le responsable métier avant d'écrire des tickets qui changeraient leur sémantique.

## 2. Règles métier constatées dans le code

### 2.1 Dates et tarification

| Règle | Implémentation observée |
|---|---|
| Période commune à tous les produits du panier | `src/components/cart/use-cart.ts` |
| Dates de début et fin incluses | `src/lib/pricing.ts:rentalDays`, migrations SQL |
| Durée maximale | 366 jours inclusifs dans la validation de demande et de devis |
| Date de début d'une demande | aujourd'hui ou future ; contrôlée côté Zod et RPC |
| Prix | centimes entiers, relus depuis PostgreSQL au dépôt de la demande |
| Dégressivité | grille globale dans `company_settings.duration_coefficients`, avec dérogation par produit via `products.degressive_pricing` |
| Lignes libres de devis | `product_id = null`, elles suivent la grille globale |
| Devis envoyé | les lignes et paramètres tarifaires sont verrouillés ; retour en brouillon requis pour modification |

La grille par défaut est `[1, 1.5, 2, 2.5, 3, 3.25, 3.5]`. Au-delà de sa longueur, chaque jour supplémentaire ajoute le dernier incrément. La migration 030 corrige le moteur SQL pour qu'un produit avec `degressive_pricing = false` soit facturé sur tous les jours. Les demandes et devis déjà enregistrés conservent leurs jours facturés stockés ; une nouvelle ligne est calculée selon la grille et le paramétrage produit courants.

**Point de vigilance :** le formulaire de devis peut prévisualiser avec la grille courante ; les lignes existantes non modifiables conservent les jours facturés en base. Les tickets de tarification devront toujours distinguer prix courant, prix historisé et jours facturés mémorisés.

### 2.2 Disponibilité

La fonction `private.peak_engaged(product, start, end)` calcule, pour chaque jour de la période demandée, la somme des quantités engagées, puis retient le maximum quotidien. La disponibilité renvoyée par `public.product_availability` est :

`max(stock_quantity - peak_engaged, 0)`

Les périodes se chevauchent sur les bornes : une location finissant le 10 et une location commençant le 10 consomment simultanément le stock le 10.

| Statut de location | Consomme la disponibilité ? |
|---|---:|
| `confirmed` | Oui |
| `preparing` | Oui |
| `delivered` | Oui |
| `returned` | Non |
| `closed` | Non |
| `cancelled` | Non |

Les demandes de devis et les devis, même acceptés, ne consomment pas le stock. Le test d'intégration « does not reserve stock » le vérifie explicitement.

**Soumission de demande :** le RPC relit les produits actifs, leurs prix et leur stock total ; il agrège les doublons d'un même produit et refuse une quantité supérieure au stock physique déclaré. Il ne refuse pas une quantité supérieure à la disponibilité sur les dates : c'est cohérent avec le fait que la demande n'est pas une réservation et que l'équipe peut proposer une alternative. Le panier affiche un avertissement de disponibilité, mais laisse continuer.

**Confirmation de location :** c'est le point de contrôle ferme. Le RPC exige un devis accepté, un compte administrateur, au moins une ligne liée à un produit et l'absence de location déjà créée pour ce devis. Il crée la location et agrège les lignes par produit. Les triggers verrouillent chaque ligne produit dans l'ordre des identifiants, recalculent le pic engagé et lèvent `STOCK_CONFLICT` si le stock est dépassé. L'échec annule toute la transaction.

La baisse du stock catalogue est également refusée si elle rendrait les locations confirmées, en préparation ou livrées sur les périodes courantes/futures sur-engagées.

### 2.3 Demande et devis

- Une demande est soumise par invité ou client ; le serveur reçoit les identifiants et quantités, puis recalcule prix, statut actif et total.
- Une demande peut être sans compte. Elle est rattachée à un compte lorsque l'adresse email est confirmée.
- La création du premier devis fait passer la demande de `pending` à `in_review`.
- Les transitions de devis sont gardées par trigger SQL. Le devis envoyé passe la demande à `quoted`, accepté à `accepted`, refusé à `declined`.
- Le client répond une seule fois à un devis envoyé, via le token secret, avant sa date de validité.
- Un devis accepté n'engage pas le stock à lui seul.
- La confirmation de location fait passer la demande à `confirmed`.
- La migration 036 permet de repasser certains devis acceptés/annulés en brouillon si aucune location active n'existe ; une location annulée associée peut être supprimée par cette opération afin de permettre une nouvelle confirmation.

**Point d'implémentation :** `createQuoteFromRequest` crée l'en-tête du devis puis ses lignes dans deux appels DB distincts. Contrairement au RPC `save_quote`, cette création initiale n'est pas atomique : une erreur sur l'insertion des lignes peut laisser un brouillon vide. À traiter comme durcissement d'intégrité.

### 2.4 Préparation, départ, retour, clôture

Transitions SQL et interface admin concordantes :

| Depuis | Vers | Effet observé |
|---|---|---|
| `confirmed` | `preparing` | renseigne `prepared_at` |
| `confirmed` | `delivered` | renseigne `delivered_at`, mouvement `rental_out` négatif |
| `confirmed` | `cancelled` | libère le stock réservé |
| `preparing` | `confirmed` | retour à l'état confirmé |
| `preparing` | `delivered` | renseigne `delivered_at`, mouvement de sortie |
| `preparing` | `cancelled` | libère le stock réservé |
| `delivered` | `returned` | renseigne `returned_at`, mouvement `rental_return` positif |
| `returned` | `closed` | renseigne `closed_at` |

Les dates et les quantités des lignes de location ne sont modifiables que tant que le statut est `confirmed` ou `preparing`. Toute modification de dates ou de quantités sur une location engagée est revérifiée contre le stock. L'adresse et les notes restent éditables après livraison.

Les mouvements `rental_out` et `rental_return` sont des écritures de traçabilité dans `stock_movements`. Ils ne modifient pas `products.stock_quantity`, qui représente le stock total déclaré. La disponibilité est calculée à partir des locations actives, pas par soustraction du stock total à chaque livraison.

**Ce qui n'existe pas dans le code inspecté :**
- checklist de picking / scan des quantités ;
- validation de complétude avant départ ;
- signature ou preuve de remise au client ;
- retour ligne par ligne ou retour partiel ;
- inspection d'état, casse, perte, nettoyage, maintenance ou quarantaine ;
- mouvement de stock distinct pour perte/casse/maintenance ;
- responsable opérationnel affecté à la préparation ou au retour.

## 3. Matrice de traçabilité code / tests

| Domaine | Sources principales inspectées | Tests existants constatés |
|---|---|---|
| Dates inclusives / durée max | `src/lib/pricing.ts`, `src/lib/validation.ts`, RPC `submit_quote_request` | `tests/unit/pricing.test.ts`, `tests/integration/database.test.ts` |
| Calcul dégressif | migrations 029 et 030, `src/lib/pricing.ts`, `quote-editor.tsx` | tests unitaires pricing ; intégration sur grille par défaut |
| Disponibilité quotidienne | migration 002, RPC `product_availability`, `actions/cart.ts` | tests intégration pic quotidien, chevauchement, période adjacente |
| Demande sans réservation | RPC demande, panier et formulaire de demande | test intégration explicite « does not reserve stock » |
| Acceptation / expiration devis | RPC `respond_to_quote`, action `quote-response.ts` | tests intégration acceptation unique, devis expiré |
| Confirmation location | RPC `confirm_rental`, triggers stock, action admin | tests intégration stock conflict, rollback, droits, unicité |
| Cycle de vie location | triggers migration 002, `labels.ts`, page admin location | test intégration transitions et mouvements |
| Logistique livraison/retrait | migrations 027/028, validation, formulaire, templates emails | `tests/unit/logistics.test.ts` |
| RLS | migration 003 | tests intégration d'isolation client/admin |

**Limite de preuve :** les tests listés existent dans le dépôt, mais n'ont pas été exécutés ici. Les tests de confirmation sont séquentiels dans la suite inspectée ; un test concurrent réel avec deux confirmations simultanées n'a pas été identifié.

## 4. Écarts et risques vérifiés

| ID | Constat | Risque | Priorité suggérée |
|---|---|---|---|
| DOM-01 | Pas de checklist de préparation ou de preuve de départ ; passage direct `confirmed → delivered` autorisé | Matériel incomplet ou non contrôlé expédié | P1 métier |
| DOM-02 | Le retour est global et indivisible ; passage à `returned` crédite toutes les quantités | Retour partiel, perte ou casse non représentés ; stock disponible trop tôt si retour déclaré à tort | P1 métier |
| DOM-03 | Aucun état indisponible/maintenance/dommage par unité ou par quantité | Le stock total peut inclure du matériel inutilisable | P1, après atelier stock |
| DOM-04 | Erreur RPC disponibilité transformée en `{}` par `getAvailability` | Le panier peut afficher l'absence de pénurie alors que la vérification a échoué | P1 technique |
| DOM-05 | `product_availability` contrôle `p_end - p_start > 366`, ce qui autorise 367 jours inclusifs, contrairement à la limite de 366 jours des demandes | Contrat d'API incohérent pour un appel direct | P2 |
| DOM-06 | Création manuelle d'un devis : en-tête et lignes insérés séparément | Brouillon vide possible après échec partiel | P1 technique |
| DOM-07 | Tests de stock vérifient les conflits séquentiels, pas la course réelle entre deux confirmations | La garantie de concurrence repose sur le verrou SQL mais n'est pas éprouvée en intégration | P1 qualité |
| DOM-08 | Aucun test DB explicite repéré pour le produit avec dégressivité désactivée | Régression possible entre calcul client et trigger SQL | P2 qualité |

DOM-04, DOM-05 et DOM-06 sont des écarts techniques concrets. DOM-01 à DOM-03 sont des limites fonctionnelles confirmées ; elles ne sont pas automatiquement des bugs tant que le processus réel de l'entreprise ne les exige pas.

## 5. Tickets candidats prêts à cadrer

Les critères ci-dessous sont suffisamment précis pour devenir des tickets d'investigation/durcissement. Les tickets d'évolution terrain restent bloqués par les décisions métier de la section 6.

### ESIL-030 — Distinguer disponibilité vérifiée, indisponibilité et erreur
- **But :** ne jamais présenter une erreur RPC comme une disponibilité sans conflit.
- **Périmètre :** `src/app/actions/cart.ts`, hook de disponibilité dans `cart-view.tsx`.
- **Acceptation :** résultat typé `available | unavailable | unknown/error` ; erreur visible et journalisable ; aucune fausse confirmation « disponible » ; la demande reste soumise à la validation serveur finale ; tests succès, stock insuffisant, RPC en erreur et réponse obsolète.
- **Dépendance :** aucune décision métier.

### ESIL-031 — Aligner la limite de période de l'API disponibilité
- **But :** garantir 366 jours inclusifs maximum partout.
- **Périmètre :** RPC `product_availability` et tests DB.
- **Acceptation :** 366 jours inclusifs acceptés ; 367 refusés ; mêmes cas de test dans Zod, TypeScript et SQL.

### ESIL-032 — Rendre atomique la création initiale d'un devis
- **But :** empêcher un brouillon sans lignes après échec partiel.
- **Périmètre :** `createQuoteFromRequest` et RPC SQL dédié.
- **Acceptation :** en-tête et lignes créés dans une seule transaction ; toute erreur annule tout ; droits admin conservés ; tests rollback et cas nominal.

### ESIL-033 — Éprouver la concurrence des confirmations
- **But :** prouver qu'un stock ne peut pas être engagé deux fois sous concurrence.
- **Périmètre :** tests d'intégration Supabase de `confirm_rental`.
- **Acceptation :** deux devis acceptés concurrents, même produit/période, stock suffisant pour un seul ; exactement une confirmation réussit ; une seule location existe ; aucune ligne orpheline ; résultat reproductible.

### ESIL-034 — Couvrir la dégressivité désactivée côté base
- **But :** empêcher toute divergence du prix client, demande, devis et PDF.
- **Périmètre :** migration 030, triggers `set_billed_days`, intégration DB.
- **Acceptation :** produit `degressive_pricing=false` facturé tous les jours dans demande et devis ; produit actif dégressif suit la grille ; ligne libre suit la grille ; les jours facturés restent stables après émission ; totaux SQL égaux aux fonctions TypeScript.

### ESIL-035 — Spécifier le modèle de préparation et de retour
- **But :** décider du niveau réel de contrôle terrain avant toute implémentation.
- **Périmètre :** atelier métier, pas de code initial.
- **Acceptation :** processus validé couvrant picking, quantités, accessoires, contrôle départ, livraison/retrait, retours partiels, casse/perte, nettoyage/maintenance, photos/preuves, opérateur, dérogations et moment précis de remise en disponibilité.
- **Dépendance :** réponses aux questions de la section 6.

## 6. Décisions métier obligatoires avant tickets d'évolution

1. **Réservation :** faut-il continuer à ne bloquer le stock qu'à la confirmation administrative, ou créer une pré-réservation temporaire à l'envoi/acceptation du devis ? Si temporaire, quelle durée et quelle libération automatique ?
2. **Date de retour :** le matériel est-il considéré disponible dès le jour de fin inclusif, ou seulement le lendemain / après heure de retour et délai de contrôle ?
3. **Préparation :** une location peut-elle être livrée sans passer par `preparing` ? La checklist doit-elle bloquer la livraison ou permettre une dérogation tracée ?
4. **Retour :** le retour est-il toujours complet en une seule fois ? Sinon, quelle quantité doit rester bloquée jusqu'au retour effectif ?
5. **État du matériel :** quels états et motifs rendent une quantité indisponible (casse, perte, nettoyage, maintenance, quarantaine) et qui peut les lever ?
6. **Granularité :** le suivi par quantité suffit-il pour tout le catalogue, ou certains produits doivent-ils être suivis individuellement (numéro de série/QR) ?
7. **Retrait dépôt :** quelles heures, marges de préparation et délais de remise en stock s'appliquent au retrait/retour au dépôt ?
8. **Rôles :** qui peut préparer, livrer, enregistrer un retour, constater un dommage, modifier le stock et clôturer ?

## 7. Conclusion et règle de passage aux tickets Claude Code

- Les règles de disponibilité et de réservation actuelles sont suffisamment traçables pour des tickets de durcissement DOM-04 à DOM-08.
- Les évolutions de planning, checklist, retours partiels, dommages, maintenance et actifs sérialisés ne sont **pas prêtes à coder** tant que les décisions de la section 6 ne sont pas prises.
- Ne pas demander à Claude Code d'inventer une règle de disponibilité, de buffer ou de remise en stock. Le ticket devra citer cette documentation et les migrations SQL comme source de vérité.
- Aucun changement applicatif n'a été effectué pendant cet audit.
