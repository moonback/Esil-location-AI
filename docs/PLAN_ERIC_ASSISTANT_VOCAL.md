# Plan d'action — Eric, technicien vocal (Gemini Live)

1er décembre 2026 · statut : **version 1 implémentée** (lots 1 à 5 ; la recette multi-navigateurs du lot 6 reste à faire) · roadmap n° 51

Écart avec le plan : le coût est estimé à partir de la durée et d'un coût par minute saisi dans les réglages (pas de tarif Gemini Live codé en dur).

## 1. Objectif

Donner à chaque **administrateur connecté** un bouton flottant, présent en bas de toutes les pages du site public et du back-office, qui ouvre une conversation **vocale bidirectionnelle en temps réel** avec « Eric », un technicien virtuel :

- il explique comment réaliser une tâche dans l'administration (créer un devis, valider une proposition SEO, confirmer une location…) ;
- il aide au diagnostic du matériel événementiel (sonorisation, éclairage, branchements) à partir des fiches du catalogue ;
- il connaît la page où se trouve l'administrateur ;
- il peut être interrompu à tout moment, comme une vraie conversation.

Le modèle est **Gemini 3.8 Live** (`gemini-3.8-live`), recommandé par Google pour les agents vocaux à faible latence. Tous les réglages se font dans l'administration.

**Hors périmètre de la première version** : accès pour les clients, vidéo ou partage d'écran, actions d'écriture automatiques dans la base.

## 2. Expérience utilisateur

| Élément | Comportement |
| --- | --- |
| Bouton | Rond, en **bas à gauche** (le contact flottant occupe déjà le bas à droite), icône micro + libellé « Eric ». Visible uniquement si le rôle est `admin` et si Eric est activé dans les réglages. |
| Ouverture | Panneau compact : avatar, état, transcription en direct, boutons **Couper le micro** et **Terminer**. |
| États | Inactif · Connexion… · À l'écoute (onde animée) · Eric parle · Erreur (message en clair et bouton Réessayer). |
| Autorisation micro | Demandée au premier clic seulement, avec une explication si elle est refusée. |
| Interruption | L'administrateur parle pendant qu'Eric répond : la lecture audio s'arrête immédiatement (barge-in). |
| Transcription | Affichée en direct (entrée et sortie), utile en environnement bruyant et pour l'accessibilité. |
| Fin de session | Bouton Terminer, touche Échap, fermeture de l'onglet, ou durée maximale atteinte (compte à rebours visible à 1 minute de la fin). |
| Mobile | Panneau plein écran en bas, cibles tactiles de 44 px minimum. |
| Accessibilité | `aria-live` sur l'état, focus géré à l'ouverture et à la fermeture, contraste conforme au thème. |

## 3. Architecture

```mermaid
sequenceDiagram
    participant A as Navigateur (admin)
    participant S as Next.js (serveur)
    participant G as Gemini Live API
    A->>S: POST /api/eric/token (cookie de session)
    S->>S: requireAdmin + réglages + quotas
    S->>G: Création d'un jeton éphémère (1 usage, contraintes verrouillées)
    G-->>S: Jeton
    S-->>A: Jeton + configuration publique
    A->>G: WebSocket Live (audio micro en continu)
    G-->>A: Audio de réponse + transcriptions
    G-->>A: Appel d'outil (ex. chercher_produit)
    A->>S: Server Action de l'outil (requireAdmin)
    S-->>A: Résultat
    A->>G: Réponse de l'outil
    A->>S: Fin de session (durée, compteurs)
```

**Choix structurants**

- **Connexion directe navigateur → Gemini** avec un **jeton éphémère** : c'est l'approche recommandée par Google pour les applications côté client. La clé `GEMINI_API_KEY` ne quitte jamais le serveur, et la latence reste minimale car l'audio ne transite pas par Next.js (les fonctions serverless ne gardent pas de WebSocket ouvert).
- **Jeton verrouillé** : 1 utilisation, ouverture de session sous 1 minute, expiration sous 30 minutes. Le modèle, la voix, la langue et les instructions système sont figés dans les contraintes du jeton : le navigateur ne peut pas les modifier.
- **Outils (function calling)** exécutés côté serveur par des Server Actions qui refont `requireAdmin()` ; le navigateur ne fait que relayer.
- **Audio** : capture micro en PCM 16 bits mono via un `AudioWorklet`, lecture du flux de réponse dans un `AudioContext` dédié. Les fréquences d'échantillonnage exactes sont à reprendre de la documentation Live API au moment du développement.
- **Durée** : sans compression du contexte, une session audio est limitée à 15 minutes. Activer la compression de fenêtre de contexte si l'on veut aller au-delà.

## 4. Réglages dans l'administration

Nouvelle page **`/admin/eric`** (entrée « Eric » dans la barre latérale), sur le modèle de la page SEO.

| Réglage | Type | Défaut |
| --- | --- | --- |
| Activer Eric | interrupteur | désactivé |
| Afficher aussi sur le site public | interrupteur | activé (admins uniquement) |
| Modèle | liste | `gemini-3.8-live` |
| Voix | liste des voix proposées par l'API | à choisir |
| Langue | liste | français |
| Personnalité et consignes | zone de texte | prompt par défaut (§ 6) |
| Durée maximale d'une session | minutes | 10 |
| Sessions maximum par administrateur et par jour | nombre | 20 |
| Budget mensuel | euros | 10 € |
| Outils autorisés | cases à cocher | tous les outils en lecture |
| Afficher la transcription | interrupteur | activé |
| Bouton « Tester la connexion » | action | — |

La page affiche aussi l'historique des sessions : date, administrateur, durée, page d'origine, outils utilisés, coût estimé.

## 5. Données (migration `2026120X_eric_assistant.sql`)

- `eric_settings` : ligne unique (`id = 1`) avec les réglages du § 4, et `updated_by`.
- `eric_sessions` : `id`, `admin_id`, `started_at`, `ended_at`, `duration_seconds`, `page_path`, `tools_used text[]`, `input_tokens`, `output_tokens`, `estimated_cost_eur`, `end_reason`.
- RLS : lecture et écriture réservées aux administrateurs (`private.is_admin()`), comme les tables `seo_*`.
- **Aucun enregistrement audio n'est conservé.** La transcription n'est stockée que si un futur réglage le prévoit explicitement (RGPD).

## 6. Personnalité d'Eric (prompt par défaut)

> Tu es Eric, technicien d'ESIL-LOCATION, société de location de matériel événementiel. Tu parles français, de façon brève, claire et chaleureuse, comme au téléphone. Tu aides l'administrateur à utiliser le back-office et à diagnostiquer le matériel. Tu ne réponds qu'à partir des informations fournies par tes outils et de la page en cours ; si tu ne sais pas, tu le dis. Tu ne modifies jamais de données toi-même. Tu ne donnes ni conseil juridique ni conseil financier. Pour toute manipulation électrique dangereuse, tu recommandes de couper l'alimentation et de faire appel à un professionnel.

Le contexte de la page (chemin, titre, identifiant de la fiche ouverte) est envoyé au début de la session.

## 7. Outils d'Eric (version 1, lecture seule)

| Outil | Rôle | Source |
| --- | --- | --- |
| `chercher_produit` | Trouver une fiche par nom ou catégorie, avec stock et caractéristiques | `searchProducts` |
| `fiche_produit` | Détail d'une fiche (caractéristiques, description) | `getProductBySlug` |
| `disponibilite` | Unités disponibles sur une période | RPC de disponibilité existante |
| `resume_tableau_de_bord` | Demandes en attente, devis à confirmer, messages non lus | requêtes de `admin/layout.tsx` |
| `guide_admin` | Étapes pour une tâche du back-office | fiches d'aide rédigées (`src/lib/eric/guides.ts`) |
| `etat_seo` | Score moyen et fiches à améliorer | tables `seo_*` |

Chaque appel est validé par Zod, limité en volume de réponse et journalisé dans `eric_sessions.tools_used`. Des outils d'écriture (créer un brouillon de devis…) pourront venir en version 2, **toujours avec confirmation à l'écran**.

## 8. Fichiers à créer ou modifier

| Fichier | Contenu |
| --- | --- |
| `supabase/migrations/2026120X_eric_assistant.sql` | Tables, contraintes, RLS |
| `src/types/database.ts` | Types régénérés |
| `src/lib/eric/config.ts` | Lecture des réglages, prompt par défaut, déclaration des outils |
| `src/lib/eric/tools.ts` | Implémentation serveur des outils (lecture seule) |
| `src/lib/eric/guides.ts` | Fiches d'aide du back-office |
| `src/app/api/eric/token/route.ts` | `requireAdmin`, quotas, création du jeton éphémère |
| `src/app/actions/eric.ts` | Outils exposés au client, fin de session, enregistrement des réglages |
| `src/components/eric/eric-button.tsx` | Bouton flottant et panneau (client) |
| `src/components/eric/use-live-session.ts` | WebSocket Live, micro, lecture audio, interruption, outils |
| `public/eric-audio-worklet.js` | Capture et conversion PCM du micro |
| `src/app/admin/eric/page.tsx` | Réglages, test de connexion, historique |
| `src/app/admin/layout.tsx` | Montage du bouton |
| `src/app/(site)/layout.tsx` | Montage du bouton si admin et réglage actif |
| `src/components/admin/sidebar.tsx` | Entrée « Eric » |
| `.env.example`, `README.md` | `GEMINI_API_KEY` et documentation |

Dépendance à ajouter : `@google/genai` (SDK officiel, création des jetons et client Live).

Sur le site public, la détection du rôle admin réutilise `getCurrentUser()` (déjà mise en cache par requête). Le bouton est chargé en `dynamic import` pour que les visiteurs ne téléchargent aucun code d'Eric.

## 9. Étapes de réalisation

| Lot | Contenu | Critère d'acceptation | Effort |
| --- | --- | --- | --- |
| 1. Socle | Migration, réglages `/admin/eric`, `GEMINI_API_KEY`, route de jeton avec `requireAdmin` et quotas | Un non-admin reçoit 401 ; un admin obtient un jeton à usage unique | 2 à 3 jours |
| 2. Voix | Hook Live : micro, lecture, interruption, transcription, durée maximale | Conversation fluide en français, interruption quasi immédiate, aucune clé visible dans le navigateur | 4 à 5 jours |
| 3. Bouton | Bouton flottant et panneau sur l'admin et sur le site (admins seulement), états, accessibilité, mobile | Invisible pour visiteurs et clients ; aucun code Eric chargé pour eux | 2 jours |
| 4. Outils | 6 outils en lecture, contexte de page, guides du back-office | Eric répond juste sur le stock et la disponibilité d'une fiche réelle | 3 à 4 jours |
| 5. Suivi | Historique des sessions, coût estimé, budget mensuel bloquant, test de connexion | Le budget atteint désactive le bouton avec un message clair | 2 jours |
| 6. Recette | Tests, documentation, essais sur Chrome, Safari iOS et Android | Liste du § 10 passée | 2 jours |

Total indicatif : **3 semaines** pour une personne.

## 10. Tests

- **Unitaires** : validation des réglages, calcul des quotas et du budget, schémas Zod des outils, contraintes du jeton.
- **Intégration** : RLS des tables `eric_*`, refus de la route de jeton sans session ou avec un rôle client.
- **Manuels** : refus du micro, perte réseau en cours de session, interruption, fin de durée, deux onglets ouverts, iOS Safari (déblocage de l'audio par geste utilisateur), casque Bluetooth.
- **Sécurité** : vérifier dans les outils de développement qu'aucune clé longue durée n'apparaît, et qu'un jeton réutilisé est refusé.

## 11. Risques

| Risque | Parade |
| --- | --- |
| Fonction « jetons éphémères » encore en Preview chez Google | Garder la création du jeton isolée dans une seule route pour pouvoir basculer vers un relais serveur WebSocket si besoin |
| Instructions système ignorées avec un jeton (signalé par des développeurs) | Placer les instructions dans les contraintes du jeton, et le vérifier dans le test de connexion |
| Coût de l'audio en continu | Durée maximale, quotas journaliers, budget mensuel bloquant, coupure automatique après un silence prolongé |
| Hallucination technique dangereuse | Prompt restrictif, réponses fondées sur les outils, consigne de sécurité électrique |
| Audio bloqué sur iOS | Démarrage de l'`AudioContext` uniquement au clic sur le bouton |
| Vie privée | Aucun audio conservé, réservé aux administrateurs, mention dans la politique de confidentialité interne |

## 12. Décisions à prendre

- [ ] Budget mensuel Gemini et durée maximale par session.
- [ ] Voix d'Eric (homme ou femme, ton) et prénom définitif.
- [ ] Eric reste en lecture seule, ou peut préparer des brouillons (devis, propositions) après confirmation ?
- [ ] Conserver ou non les transcriptions (durée de conservation si oui).
- [ ] Ouverture ultérieure aux clients (assistant de choix du matériel, roadmap n° 45) ?

## Sources

- [Gemini Live API — vue d'ensemble](https://ai.google.dev/gemini-api/docs/live-api)
- [Jetons éphémères](https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens)
- [Capacités de la Live API](https://ai.google.dev/gemini-api/docs/live-api/capabilities)
- [Bonnes pratiques Live API](https://ai.google.dev/gemini-api/docs/live-api/best-practices)
- [Modèles Gemini](https://ai.google.dev/gemini-api/docs/models)
