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
