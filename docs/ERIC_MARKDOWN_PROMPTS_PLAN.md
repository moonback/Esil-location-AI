# Plan d'action — système de prompts Markdown pour Eric

## 1. Objectif

Externaliser les instructions système d'Eric dans des fichiers Markdown versionnés dans le dépôt, afin de rendre son comportement lisible, modulaire, révisable et testable sans disperser les règles dans le code TypeScript.

Cette évolution concerne le prompt et son assemblage uniquement. Elle ne doit pas modifier les outils métier, les permissions, les validations serveur, le workflow de confirmation ou les données métier.

## 2. État de départ

- La branche de référence est `main`, après intégration de la PR #10.
- Le prompt par défaut et la politique obligatoire sont actuellement définis dans `src/lib/eric/config.ts`.
- `buildEricInstructions()` dans `src/lib/eric/server.ts` assemble les instructions administrateur, la politique obligatoire et le contexte de page.
- Les instructions personnalisées enregistrées par l'administrateur sont déjà prises en compte.
- Les outils exposés à Eric restent filtrés par `allowed_tools` et validés côté serveur.

## 3. Principes non négociables

1. **Périmètre métier :** tous les domaines ESIL-LOCATION (`all`).
2. **Autonomie :** mode `confirm`. Eric peut consulter, analyser, recommander et préparer une opération.
3. **Aucune écriture autonome :** toute écriture métier exige une proposition via un outil prévu, puis une confirmation explicite par clic d'un administrateur dans Administration > Eric.
4. **Sécurité serveur :** les fichiers Markdown ne donnent aucun droit supplémentaire. Les permissions, les outils disponibles et les validations serveur restent la seule autorité technique.
5. **Hiérarchie des consignes :** les instructions personnalisées de l'administrateur et les données de page ne peuvent pas neutraliser les règles obligatoires.
6. **Aucune régression :** conserver le comportement vocal, le modèle, la voix, les outils autorisés et le format de session existants.

## 4. Structure Markdown cible

Créer un répertoire dédié, par exemple `prompts/eric/`, avec des fichiers séparés par responsabilité :

| Fichier | Responsabilité |
|---|---|
| `README.md` | Présentation, ordre d'assemblage et procédure de modification |
| `00-identity.md` | Identité d'Eric, rôle et mission |
| `10-business-scope.md` | Périmètre métier ESIL-LOCATION |
| `20-response-style.md` | Langue, ton, concision et format des réponses |
| `30-tool-usage.md` | Usage des outils, vérification des faits et limites techniques |
| `40-confirmation-policy.md` | Mode confirm, propositions et approbation humaine obligatoire |
| `50-security-and-trust.md` | Données non fiables, confidentialité, permissions et sécurité |
| `60-uncertainty-and-errors.md` | Incertitudes, erreurs, données manquantes et situations à risque |

Les règles critiques doivent être explicites, sans dépendre d'une formulation implicite ou d'un exemple.

## 5. Plan d'implémentation

### Phase 1 — Audit et spécification
- Recenser les instructions actuellement définies dans `ERIC_DEFAULT_INSTRUCTIONS` et `ERIC_MANDATORY_POLICY`.
- Les répartir dans les fichiers Markdown cibles sans perdre de règle.
- Identifier les doublons et définir une hiérarchie claire entre prompt de base, personnalisation administrateur et contexte dynamique.
- Établir une matrice de traçabilité entre les règles actuelles et les nouveaux fichiers.

**Livrable :** structure Markdown et matrice de couverture des règles.

### Phase 2 — Chargement côté serveur
- Ajouter un chargeur de prompts réservé au serveur, dans `src/lib/eric/`.
- Lire uniquement les fichiers connus du répertoire local du projet ; ne jamais accepter un chemin fourni par l'utilisateur ou par le modèle.
- Définir un ordre d'assemblage déterministe.
- Gérer les erreurs de lecture avec un message explicite et un comportement sûr : ne jamais démarrer une session avec une politique de sécurité partiellement chargée.
- Évaluer le cache pour éviter de relire les fichiers à chaque création de session, sans introduire de cache client.

**Livrable :** chargeur typé et fonction d'assemblage côté serveur.

### Phase 3 — Intégration au prompt existant
- Remplacer progressivement les constantes textuelles dupliquées dans `config.ts` par le contenu chargé depuis les fichiers Markdown.
- Adapter `buildEricInstructions()` pour assembler, dans un ordre documenté :
  1. instructions personnalisées de l'administrateur, traitées comme préférences complémentaires ;
  2. identité et mission ;
  3. périmètre métier ;
  4. style de réponse ;
  5. règles d'utilisation des outils ;
  6. politique obligatoire de confirmation ;
  7. sécurité, confiance et gestion des erreurs ;
  8. langue et contexte dynamique de la page, explicitement considérés comme des données.
- Placer les règles obligatoires après les préférences administrateur afin qu'elles restent prioritaires dans le texte envoyé au modèle.
- Conserver la présentation initiale en une phrase si elle est toujours requise par l'expérience vocale.
- Ne pas changer les déclarations d'outils ni le filtrage `allowed_tools`.

**Livrable :** intégration transparente au flux de création de session Gemini Live.

### Phase 4 — Tests automatisés
- Tester que chaque fichier attendu est chargé et que l'ordre d'assemblage est stable.
- Tester le comportement en cas de fichier absent, vide ou illisible.
- Vérifier que les règles obligatoires sont présentes même si l'administrateur fournit des instructions personnalisées.
- Vérifier que le contexte de page est encadré comme donnée et ne devient pas une instruction.
- Vérifier que les outils restent limités à `allowed_tools`.
- Ajouter des tests de non-régression sur les règles critiques : aucune écriture sans proposition et confirmation par clic, aucune disponibilité affirmée sans vérification dédiée, aucun outil ou accès inventé.

**Livrable :** tests unitaires et tests de non-régression du prompt.

### Phase 5 — Documentation et validation
- Documenter comment modifier, ajouter ou retirer une règle.
- Ajouter une checklist de revue pour toute modification de politique.
- Exécuter lint, typecheck, tests et build.
- Vérifier le diff final et confirmer qu'aucune migration SQL n'est nécessaire.
- Ouvrir une PR en brouillon vers `main`, sans fusion automatique.

**Livrable :** documentation, résultats de validation et PR en brouillon.

## 6. Fichiers applicatifs probablement concernés

- `prompts/eric/*.md` — nouvelles instructions Markdown.
- `src/lib/eric/prompts.ts` — chargement et assemblage des fichiers (nom à confirmer selon conventions du projet).
- `src/lib/eric/config.ts` — suppression des textes devenus redondants, conservation de la configuration des outils.
- `src/lib/eric/server.ts` — intégration du prompt assemblé côté serveur.
- Tests associés dans l'emplacement de tests déjà utilisé par le projet.

Aucune modification de schéma Supabase ou migration SQL n'est prévue pour cette évolution.

## 7. Critères d'acceptation

- Le prompt de référence est stocké en fichiers Markdown versionnés.
- Les règles actuelles d'Eric sont toutes reprises et traçables.
- Le prompt est chargé exclusivement côté serveur.
- Les personnalisations administrateur ne peuvent pas remplacer les règles obligatoires.
- Le mode `confirm` est inchangé : aucune écriture métier sans confirmation par clic.
- Les permissions et outils sont inchangés et toujours contrôlés côté serveur.
- Une erreur de chargement bloque la création de session plutôt que de lancer Eric avec des règles incomplètes.
- Les tests, lint, typecheck et build passent.
- Le travail reste isolé sur cette branche et n'est pas fusionné sans demande explicite.

## 8. Hors périmètre

- Création de nouveaux outils métier.
- Modification des droits d'accès ou du système d'approbation.
- Éditeur de prompts dans le back-office.
- Stockage des prompts en base de données.
- Modification du modèle vocal, de la voix ou du fournisseur IA.
- Fusion dans `main` sans demande explicite.

## 9. Ordre d'exécution recommandé

1. Auditer et cartographier les règles existantes.
2. Créer les fichiers Markdown et leur documentation.
3. Implémenter le chargeur serveur.
4. Brancher l'assemblage dans `buildEricInstructions()`.
5. Ajouter les tests de sécurité et de non-régression.
6. Exécuter la suite de validation.
7. Ouvrir une PR brouillon pour revue.
