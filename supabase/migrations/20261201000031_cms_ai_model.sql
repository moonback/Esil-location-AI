-- OpenRouter model used by the page editor's AI block generator (Admin › Paramètres).
-- Null = fall back to the SEO model (seo_settings.openrouter_model).
alter table public.company_settings
  add column cms_ai_model text
  check (cms_ai_model is null or cms_ai_model ~ '^[a-zA-Z0-9._:/-]{3,160}$');
