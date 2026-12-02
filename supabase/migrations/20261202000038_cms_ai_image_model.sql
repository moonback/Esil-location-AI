-- OpenRouter image model for AI-generated article covers (Admin › Paramètres).
-- Null = fall back to OPENROUTER_IMAGE_MODEL, then google/gemini-2.5-flash-image.
alter table public.company_settings
  add column cms_ai_image_model text
  check (cms_ai_image_model is null or cms_ai_image_model ~ '^[a-zA-Z0-9._:/-]{3,160}$');
