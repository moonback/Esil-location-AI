-- Eric's new lister_produits tool (full catalogue, paginated): enable it wherever product search is already allowed.
update public.eric_settings
set allowed_tools = array_append(allowed_tools, 'lister_produits')
where 'chercher_produit' = any(allowed_tools)
  and not ('lister_produits' = any(allowed_tools));
