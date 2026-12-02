# 13 — Décisions stratégiques recommandées

## Décisions à prendre

### D-01 — Cible produit
**Recommandation :** optimiser d'abord une agence événementielle mono-dépôt ; traiter le SaaS multi-tenant comme un chantier séparé soumis à validation business.  
**Pourquoi :** le modèle actuel et le cahier des charges décrivent une agence, un dépôt et un rôle admin/customer.

### D-02 — Architecture
**Recommandation :** conserver Next.js + Supabase/PostgreSQL en monolithe modulaire.  
**Pourquoi :** la logique métier transactionnelle en base est un atout et aucun élément inspecté ne justifie une réécriture ou des microservices.

### D-03 — Modèle de parc
**Recommandation :** inventaire hybride, quantité pour masse et actif sérialisé pour équipements à valeur/risque.  
**Pourquoi :** traçabilité unitaire universelle serait coûteuse et inutile pour les lots d'articles identiques.

### D-04 — Disponibilité
**Recommandation :** formaliser une disponibilité nette intégrant buffer, transport, nettoyage, maintenance et kits, puis conserver son calcul côté PostgreSQL.  
**Pourquoi :** une réponse IA ou un calendrier frontend ne doit jamais décider de la capacité réelle.

### D-05 — Cycle commercial
**Recommandation :** préserver le modèle sur devis, mais introduire des options temporaires expirables si le métier le demande, séparées de la réservation ferme.  
**Pourquoi :** une demande entrante ne doit pas bloquer le stock sans engagement.

### D-06 — Finance
**Recommandation :** intégrer progressivement factures, avoirs, cautions et paiements via un prestataire spécialisé, sans reconstruire un logiciel comptable.  
**Pourquoi :** la conformité, le rapprochement et les webhooks exigent une expertise dédiée.

### D-07 — IA
**Recommandation :** faire évoluer Eric vers un copilote outillé ; agents spécialisés = workflows métier réutilisant les mêmes outils et politiques.  
**Pourquoi :** multiplier les agents sans données/permissions stables multiplie le risque et le coût.

### D-08 — Autonomie IA
**Recommandation :** lecture seule par défaut, proposition ensuite, approbation humaine pour toute action engageante ; double contrôle pour finance et suppression.  
**Pourquoi :** la responsabilité métier doit rester explicite et auditée.

### D-09 — Mobile
**Recommandation :** commencer par une PWA terrain, pas une application native.  
**Pourquoi :** tester QR, photo, checklists et réseau dégradé avant de supporter deux applications.

### D-10 — Données analytiques
**Recommandation :** dictionnaire KPI et vues agrégées dans PostgreSQL d'abord ; entrepôt séparé seulement si volumes/BI le justifient.  
**Pourquoi :** éviter la complexité avant la maturité de la donnée.

## Arbitrages à ne pas différer

1. Une seule agence ou futur SaaS multi-client ?
2. Quels équipements nécessitent une traçabilité unitaire ?
3. À quel instant le stock est-il engagé : acceptation devis, signature, acompte ou validation manuelle ?
4. Quelle politique de caution, pénalité et annulation ?
5. Qui peut modifier prix, confirmer une location, clôturer un retour et valider une remise ?
6. Quel outil comptable doit recevoir factures et règlements ?
7. Quel niveau de service client et quel canal de support sont visés ?

## Vision dirigeant

À 3–5 ans, ESIL-LOCATION doit être le cockpit métier de l'agence : le commercial sait quoi proposer, le magasin sait quoi préparer, le terrain sait quoi remettre et reprendre, le dirigeant sait ce qui rapporte et l'IA aide chacun à agir plus vite sans prendre le contrôle des engagements. La priorité n'est pas l'autonomie maximale ; c'est la fiabilité maximale avec une assistance intelligente.
