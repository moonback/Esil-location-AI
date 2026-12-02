-- OpenRouter model used by Eric's web search and product copywriting; null = the CMS model, then the SEO one.
alter table public.eric_settings
  add column search_model text check (search_model is null or search_model ~ '^[a-zA-Z0-9._:/-]{3,160}$');
