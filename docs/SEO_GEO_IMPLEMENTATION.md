# Référencement IA et visibilité machine-readable

## Endpoint public

- URL : `/llms.txt`
- Implémentation : `src/app/llms.txt/route.ts`
- Générateur pur : `src/lib/seo/llms.ts`
- Cache : 1 heure côté navigateur, 24 heures côté CDN, avec stale-while-revalidate.
- Sources : catégories actives visibles, produits actifs rattachés à une catégorie visible et instantanés CMS publiés.
- Aucun brouillon, donnée client, stock, URL privée, tarif final ou information d'administration n'est exposé.

Le document présente les pages principales, les catégories, un échantillon de fiches produits et les contenus éditoriaux publiés. Il rappelle explicitement le modèle commercial sur devis : une demande n'est pas une réservation ferme et le site ne prend pas de paiement en ligne.

## Limites volontaires

`llms.txt` est un fichier de découverte et de contexte pour les outils qui choisissent de le lire. Sa présence ne garantit ni citation, ni indexation, ni positionnement dans ChatGPT, Gemini, Perplexity ou Google AI Overviews. Les assistants doivent continuer à vérifier les pages publiques et les données de chaque fiche.

Les produits sont limités aux 200 fiches actives les plus récemment modifiées et les pages éditoriales aux 100 dernières publiées pour garder une réponse légère. Le sitemap XML reste la référence exhaustive des URL indexables.

## Vérification

- `npm test -- tests/unit/seo-llms.test.ts`
- `npm run typecheck`
- Après déploiement : ouvrir `https://<domaine-canonique>/llms.txt`, vérifier les liens, l'absence de brouillons et la cohérence du modèle sur devis.

## Mesure réelle des Core Web Vitals

- Composant client : `src/components/seo/web-vitals-reporter.tsx`, chargé depuis le layout racine.
- Endpoint : `POST /api/metrics/web-vitals`, mêmes origines uniquement, validation stricte et limitation de débit par empreinte HMAC éphémère.
- Stockage : table `seo_web_vitals`, accessible en lecture aux administrateurs uniquement ; écriture via `SUPABASE_SECRET_KEY` côté serveur.
- Mesures : LCP, INP, CLS, FCP et TTFB, avec type d'appareil et chemin public. Aucune IP, chaîne de requête, donnée de formulaire ou route admin n'est conservée.
- Rétention : purge opportuniste des lignes de plus de 90 jours.
- Tableau : p75 calculé sur les échantillons des 28 derniers jours, plafonnés aux 5 000 événements les plus récents ; les indicateurs affichent le mobile en priorité et le global en complément ; les pages sont classées par volume d’échantillons LCP mobile.
- Limitation de débit : 30 événements/minute par empreinte HMAC et par instance serveur. Cette protection est volontairement sans conservation d’adresse IP ; elle n’est pas un quota global distribué.

Appliquer aussi la migration `20261203000052_seo_web_vitals.sql` avant d'attendre des données. Les premières mesures apparaîtront après le déploiement et les visites réelles. Un faible échantillon ne constitue pas un résultat statistiquement représentatif. Le rapport CrUX/PageSpeed reste la référence externe pour comparer les seuils Google.
