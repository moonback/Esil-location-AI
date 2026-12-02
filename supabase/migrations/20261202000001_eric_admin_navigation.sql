-- Eric's new naviguer_backoffice tool: let the assistant open any back-office section or record.
update public.eric_settings
set allowed_tools = array_append(allowed_tools, 'naviguer_backoffice')
where not ('naviguer_backoffice' = any(allowed_tools));
