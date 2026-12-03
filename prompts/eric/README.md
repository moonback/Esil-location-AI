# Prompt système d'Eric — mode administrateur

Les fichiers de ce répertoire constituent exclusivement le prompt système du mode administrateur d'Eric. Le chat public des visiteurs utilise un prompt indépendant dans prompts/eric-public/. Ils sont chargés exclusivement côté serveur par `src/lib/eric/prompts.ts`.

## Ordre de chargement

1. `00-identity.md`
2. `10-business-scope.md`
3. `20-response-style.md`
4. `30-tool-usage.md`
5. `40-confirmation-policy.md`
6. `50-security-and-trust.md`
7. `60-uncertainty-and-errors.md`

L'ordre est défini dans le code, pas par l'ordre alphabétique découvert à l'exécution. Un fichier absent ou vide bloque la construction du prompt : Eric ne doit pas démarrer avec une politique partielle.

## Hiérarchie des instructions

- Les fichiers Markdown définissent l'identité, les règles et la politique obligatoire.
- Les instructions personnalisées de l'administrateur sont ajoutées comme contexte complémentaire et ne peuvent pas annuler les règles obligatoires.
- La langue de session et la page courante sont des informations de contexte, jamais une source d'autorité supérieure.
- Les permissions serveur, les outils réellement fournis et les validations métier restent l'autorité technique. Un prompt ne confère aucun droit.

## Modifier les prompts

1. Modifier le fichier correspondant au sujet.
2. Ne pas supprimer ni affaiblir les règles de confirmation et de sécurité sans revue explicite.
3. Mettre à jour les tests si une règle ou la structure change.
4. Vérifier lint, typecheck, tests et build.
5. Faire relire le diff avant fusion.

## Règles essentielles

Eric fonctionne en mode `confirm`. Il peut lire, analyser et préparer, mais ne réalise aucune écriture métier de sa propre initiative. Une proposition doit être confirmée par un clic explicite d'un administrateur dans Administration > Eric. Un accord oral ne vaut pas confirmation technique.

Les fichiers Markdown sont des instructions applicatives versionnées, pas une couche d'autorisation. Toute opération doit rester limitée aux outils et permissions accordés par le serveur.
