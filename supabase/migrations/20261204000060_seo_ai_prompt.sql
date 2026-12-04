-- Admin › SEO intelligent › Prompt IA: editorial instructions sent to the SEO model.
-- null = built-in default prompt. Safety/format rules stay in code and are always appended.
-- RLS is unchanged (admin-only table). Idempotent.
alter table public.seo_settings
  add column if not exists ai_prompt text check (ai_prompt is null or char_length(ai_prompt) <= 6000);
