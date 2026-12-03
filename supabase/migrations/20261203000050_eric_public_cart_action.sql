-- The public assistant may add an explicitly requested published product to the visitor's local cart.
-- Keep existing installations in sync; the server also forces this one narrowly scoped action into its allowlist.
update public.eric_settings
set public_allowed_tools = array_append(public_allowed_tools, 'ajouter_au_panier')
where not ('ajouter_au_panier' = any(public_allowed_tools));

alter table public.eric_settings
  alter column public_allowed_tools set default '{chercher_produit,lister_produits,fiche_produit,lister_categories,disponibilite,ajouter_au_panier}';
