-- Enable Eric's web search tool (OpenRouter web plugin) wherever product proposals are enabled.
update public.eric_settings
  set allowed_tools = array_append(allowed_tools, 'rechercher_internet')
  where 'proposer_nouveau_produit' = any(allowed_tools)
    and not ('rechercher_internet' = any(allowed_tools));
