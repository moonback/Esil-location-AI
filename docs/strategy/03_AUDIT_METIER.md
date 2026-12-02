# 03 — Audit métier : agence de location événementielle

## 1. Parc matériel

| Capacité | État vérifié/documenté | Manque prioritaire |
|---|---|---|
| Catalogue, catégories, photos, caractéristiques, prix | Présent, hiérarchie et recherche ; images multi-galerie | Compléter attributs normalisés, poids/encombrement, état, accessoires compatibles |
| Stock quantitatif | Présent par produit, mouvements et disponibilité journalière | Inventaire par exemplaire pour matériel à forte valeur, lots/kits, stock tampon |
| Disponibilité | Contrôle en base à la confirmation, concurrence protégée par verrou produit | Délais de préparation, transport, nettoyage, quarantaine, buffers par catégorie |
| Maintenance | Pas de module maintenance démontré | Immobilisation, ordre de travail, préventif, coûts, pièces, historique |
| Traçabilité | stock_movements, audit_log | Historique unitaire, responsable, photos, QR/barcode, localisation |
| Accessoires/kits | Produits complémentaires et packs de devis évoqués ; composition de stock non prouvée | Kits composés avec disponibilité calculée sur composants |
| Multi-dépôt / géolocalisation / IoT | Hors périmètre du cahier des charges | À différer ; modèle de localisation avant capteurs |

**Recommandation :** modèle hybride. Garder les quantités pour chaises, vaisselle et consommables ; ajouter des actifs sérialisés pour sono, éclairage, machines et équipements coûteux. Ne pas forcer une traçabilité unitaire pour chaque article à faible valeur.

## 2. Cycle de location

| Étape | Présent | À compléter |
|---|---|---|
| Demande | Formulaire structuré, dates, événement, livraison/retrait, horaires et accès | Qualification commerciale, SLA, détection doublons |
| Devis | Brouillon, lignes, remise, frais, PDF, envoi, lien de réponse | Versions formelles, conditions contractuelles versionnées, approbation tarifaire |
| Acceptation | Acceptation/refus en ligne selon statut et validité | Transformer explicitement en commande confirmée et informer du statut d'engagement stock |
| Réservation | Non ferme au stade demande ; équipe confirme après acceptation | Option temporaire de stock avec expiration configurable si processus métier l'exige |
| Contrat | Non démontré | Contrat PDF versionné, signature électronique, preuve et horodatage |
| Caution/paiement | Hors périmètre explicite | Dépôt, préautorisation, remboursement, paiements partiels |
| Départ/retour | Statuts confirmed/preparing/delivered/returned/closed ; mouvements stock | Scan de sortie/retour, checklists, accessoires, photos, état contradictoire |
| Retard/annulation | Statuts et transitions encadrés | Alertes, prorogation, recalcul tarifaire, pénalités validées |
| Litige/sinistre | Non démontré | Dossier incident, photos, responsabilités, devis réparation, assurance |
| Facturation/avoirs | Pas de facturation comptable démontrée | Facture légale, avoir, numérotation, TVA, export comptable |

## 3. Opérations et terrain

Le système connaît la préparation, livraison et retour comme états, et les demandes collectent des informations logistiques (heures, accès, livraison ou retrait). Il ne faut pas confondre statuts de location et orchestration détaillée des équipes.

À développer dans l'ordre :
1. Planning quotidien par date et type d'opération.
2. Liste de préparation avec quantités et kits.
3. Contrôle départ/retour, état, accessoires, photos et signature.
4. Gestion des immobilisations avec motif et date de remise en service.
5. Affectation chauffeur/équipe et tournée de livraison.
6. Maintenance préventive et corrective.
7. QR codes et scan mobile PWA lorsque les processus sont stabilisés.

## 4. Commercial et CRM

Présent : profils client, demandes invitées rattachables après confirmation email, historique demandes/devis, notes internes de demande, emails transactionnels, formulaire contact.

Manques : entreprises et contacts multiples, sites de livraison récurrents, conditions commerciales par compte, segmentation, consentements marketing distincts, tâches/relances, pipeline de prospection, scoring de prospects, historique d'interactions centralisé, motifs de perte de devis et mesure de conversion.

Recommandation : enrichir progressivement le CRM autour d'un compte client (particulier ou entreprise), contacts, adresses/sites, timeline d'événements et tâches. Ne pas construire un CRM généraliste sans lien avec les devis et la récurrence de location.

## 5. Finance et pilotage

Le montant des demandes et devis est calculé ; les montants sont en centimes et le devis peut inclure livraison, frais et remise. Cela ne constitue pas un grand livre comptable.

Manquent ou ne sont pas démontrés : facture, paiement, remboursement, caution, échéancier, impayé, avoir, coûts d'achat, coûts de maintenance, amortissement, marge, TVA détaillée, rapprochement bancaire et export comptable.

Priorité : définir la source de vérité des montants et statuts financiers avant d'ajouter des dashboards de rentabilité. Les marges par équipement ne peuvent être fiables sans coût d'acquisition, frais de réparation, transport et amortissement.

## 6. Règles métier à formaliser avec le dirigeant

- Date de mise à disposition réelle : fin de location, retour dépôt, inspection ou remise en stock ?
- Durée et coût du buffer de préparation/nettoyage.
- Réservation provisoire et délai d'expiration après acceptation du devis.
- Politique de retards, prolongations, annulation et remboursement.
- Montant et calcul de caution selon familles/risques.
- Conditions de location, responsabilité, assurance, casse/perte.
- Distinction consommable, stock de masse, kit et actif sérialisé.
- Gestion des sous-locations fournisseurs et des transferts.
- Tarifs HT/TTC, TVA et obligations de facturation.
- Conservation des photos et données personnelles.

## 7. Conclusion métier

La couverture commerciale est déjà cohérente pour une agence mono-dépôt vendant sur devis. L'écart entre « gestion de location » et « système d'exploitation de l'agence » se situe surtout après l'acceptation du devis : engagements contractuels/financiers, préparation, traçabilité du matériel, retour, maintenance et analyse de rentabilité. Ces briques doivent précéder l'IA prédictive.
