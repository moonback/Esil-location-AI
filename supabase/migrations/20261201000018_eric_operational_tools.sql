-- Enable the expanded, read-only Eric toolset for the existing singleton settings row.
-- No write-capable tool is introduced by this migration.
update public.eric_settings
set allowed_tools = array[
  'chercher_produit',
  'fiche_produit',
  'disponibilite',
  'resume_tableau_de_bord',
  'guide_admin',
  'etat_seo',
  'rechercher_demande',
  'rechercher_devis',
  'rechercher_location',
  'planning_locations',
  'historique_stock',
  'rechercher_page',
  'resume_activite'
]::text[]
where id = 1;
