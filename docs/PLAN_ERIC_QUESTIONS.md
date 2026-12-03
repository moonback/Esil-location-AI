# Plan — Questions de clarification de l'assistant (site public)

## Objectif

Quand la demande d'un visiteur est floue (« je veux du matériel pour un mariage »), l'assistant pose **une question ciblée à la fois** (date, nombre d'invités, intérieur/extérieur, budget…) avant de proposer du matériel. La question s'affiche dans un **composant dédié** au-dessus du champ de saisie : le visiteur clique une réponse proposée (ou en coche plusieurs), ou tape sa propre réponse.

## Principe retenu : un pseudo-outil `poser_question`

Plutôt que de deviner une question dans le texte Markdown, le modèle appelle un outil structuré :

```json
{ "question": "Combien d'invités attendez-vous ?", "options": ["Moins de 50", "50 à 150", "Plus de 150"], "choix_multiple": false }
```

- Fonctionne avec les deux moteurs existants (Gemini et OpenRouter) via `chat-engines.ts`, sans rien y changer.
- L'outil **n'est jamais exécuté** : le serveur arrête la boucle, renvoie la question au client et attend la réponse du visiteur au tour suivant.
- Il n'est **pas** ajouté à `ERIC_TOOLS` : il n'apparaît donc ni dans les réglages admin, ni dans `runEricTool`, ni dans la session vocale.

Aucun changement Supabase : les conversations visiteurs restent dans le navigateur (`visitor-chats.ts`).

## Étapes

### 1. Déclaration de l'outil — `src/lib/eric/config.ts`
- Exporter `ERIC_QUESTION_TOOL` (déclaration `FunctionDeclaration`, nom `poser_question`) : `question` (string, requis), `options` (2 à 6 chaînes courtes), `choix_multiple` (boolean, facultatif).
- Exporter le schéma zod `ericQuestionSchema` (question ≤ 200 car., options 2–6 × ≤ 80 car.) et le type `EricQuestion`, partagés serveur/client.

### 2. Consignes du modèle — `buildEricPublicInstructions` dans `src/lib/eric/server.ts`
Ajouter une règle :
- Si une information indispensable manque (type d'événement, date, nombre de personnes, lieu intérieur/extérieur), appelle `poser_question` **au lieu** de répondre au hasard.
- Une seule question par tour, au plus 3 dans une conversation ; ensuite propose avec des hypothèses explicites.
- Ne pose pas de question dont la réponse est déjà dans la conversation.
- Propose des options courtes et concrètes ; le visiteur peut toujours répondre librement.

### 3. Route publique — `src/app/api/eric/public/route.ts`
- Ajouter `ERIC_QUESTION_TOOL` à la liste `tools` passée à `createChatEngine`.
- Dans la boucle, avant le contrôle `isEricToolName` : si un appel s'appelle `poser_question`, valider ses arguments avec `ericQuestionSchema` ;
  - valides → mémoriser la question, sortir de la boucle (pas de `addResults`) ;
  - invalides → renvoyer `{ erreur: "Question invalide." }` comme résultat d'outil et continuer.
- Dans l'événement `done`, le message `eric` porte la question : `content` = texte déjà streamé + la question (pour que l'historique envoyé au modèle reste lisible), `tool_name: "poser_question"`, `tool_args: { question, options, choix_multiple }`.
- Aucun nouveau type d'événement NDJSON : `EricChatEvent` reste inchangé.

### 4. Nouveau composant — `src/components/eric/eric-question-card.tsx`
`EricQuestionCard({ question, disabled, onAnswer })` :
- Affiche la question et les options en puces (même style que les suggestions de `public-assistant.tsx`).
- Choix simple : un clic envoie l'option.
- Choix multiple : cases à cocher + bouton « Valider » (envoie « A, B »).
- Ligne d'aide : « ou écrivez votre réponse ci-dessous » (le champ de saisie reste actif).
- Accessibilité : `role="group"` + `aria-labelledby` sur la question, vraies `<button>` / `<input type="checkbox">`, focus visible `ring-brass`, navigation clavier native.
- Animation d'entrée légère (opacity + translateY 4px, 150 ms, `motion-reduce:transition-none`) — à valider avec `emil:animate`.

### 5. Intégration — `src/components/eric/public-assistant.tsx`
- `pending = dernier message` s'il est de type `eric` avec `tool_name === "poser_question"`, et si `!chat.sending`.
- Afficher `<EricQuestionCard>` juste au-dessus du `composer` dans la zone sticky ; `onAnswer={(text) => submit(text)}`.
- Dès que le visiteur répond (clic ou saisie), le message suivant existe : la carte disparaît d'elle-même.
- `EricMessageList` affiche déjà le `content` du message (texte + question) : rien à changer, la question reste visible dans l'historique.

### 6. Vérifications
- `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- Test manuel (navigateur) : demande vague → carte avec options ; clic → réponse envoyée, l'assistant enchaîne ; demande précise → pas de question ; choix multiple ; réponse libre au clavier ; reprise d'une conversation sauvegardée dont le dernier message est une question ; mobile (375 px) et `prefers-reduced-motion`.
- Petit test unitaire de `ericQuestionSchema` (arguments valides / trop d'options / question vide).

## Hors périmètre (à décider plus tard)
- Même mécanisme dans le chat admin (`/api/eric/chat`) : possible sans migration (message `eric` avec `tool_args`), mais non demandé.
- Session vocale (Gemini Live) : les questions y restent orales.
- Formulaire à plusieurs questions d'un coup : volontairement exclu (une question par tour reste plus naturelle en chat).

## Risques
- Le modèle peut abuser des questions : limité par la consigne (≤ 3) et à surveiller en conditions réelles.
- Certains modèles OpenRouter gèrent mal les appels d'outils : dans ce cas l'assistant répond simplement sans carte, rien ne casse.
