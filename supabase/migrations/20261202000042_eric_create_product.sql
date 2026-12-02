-- Eric may propose a new catalogue product; it is created only after an admin clicks "Confirmer".
alter table public.eric_action_requests drop constraint eric_action_requests_action_type_check;
alter table public.eric_action_requests add constraint eric_action_requests_action_type_check
  check (action_type in ('create_quote_draft','confirm_rental','create_product'));

-- Enable the new tool for existing settings; admins can still untick it.
update public.eric_settings
  set allowed_tools = array_append(allowed_tools, 'proposer_nouveau_produit')
  where not ('proposer_nouveau_produit' = any(allowed_tools));
