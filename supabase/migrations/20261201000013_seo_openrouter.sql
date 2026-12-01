-- OpenRouter configuration: keep credentials in hosting secrets, store only the selected model.
alter table public.seo_settings
  add column openrouter_model text not null default 'openai/gpt-4.1-mini'
  check (char_length(openrouter_model) between 3 and 160);
