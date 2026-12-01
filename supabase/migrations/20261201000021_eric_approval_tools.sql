-- Add the proposal-only tools to existing Eric configurations.
update public.eric_settings
set allowed_tools = array(
  select distinct tool_name
  from unnest(allowed_tools || array['preparer_devis_brouillon','proposer_confirmation_location']::text[]) as tool_name
)
where id = 1;
