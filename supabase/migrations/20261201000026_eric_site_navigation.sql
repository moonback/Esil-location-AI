-- Enable Eric's new read-only public-site navigation capabilities for the existing installation.
-- Preserve every tool already enabled by the administrator.
update public.eric_settings
set allowed_tools = (
  select array_agg(distinct tool order by tool)
  from unnest(allowed_tools || array['lister_categories', 'naviguer_site']::text[]) as enabled(tool)
)
where id = 1;
