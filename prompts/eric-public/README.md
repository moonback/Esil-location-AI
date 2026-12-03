# Prompt système d'Eric — mode public

Ce répertoire contient exclusivement les instructions du chat écrit destiné aux visiteurs du site ESIL-LOCATION.

Le prompt du mode public est volontairement séparé de celui du mode administrateur, situé dans prompts/eric/. Il ne contient aucune instruction d'administration, aucune permission interne et aucune politique d'écriture métier.

## Ordre de chargement

1. 00-identity.md
2. 10-discovery-method.md
3. 20-clarification.md
4. 30-catalogue-and-pricing.md
5. 40-privacy-and-safety.md
6. 50-response-style.md

L'ordre est fixé dans src/lib/eric/prompts.ts. Un fichier absent ou vide bloque la construction du prompt public.

## Principes

- Le visiteur est le seul public cible de ce prompt.
- Le conseiller aide à choisir du matériel et à préparer une demande de devis.
- Les informations catalogue et disponibilités doivent provenir des outils autorisés.
- Aucun accès aux données internes, aux dossiers clients ou aux fonctions d'administration.
- Les préférences publiques configurées par l'administrateur restent complémentaires et ne remplacent pas les règles du prompt.

## Modifier les instructions

Modifier le fichier correspondant au sujet, conserver les limites de sécurité et mettre à jour les tests si la structure ou une règle change. Les outils et permissions sont définis côté serveur : un fichier Markdown ne peut pas les élargir.
