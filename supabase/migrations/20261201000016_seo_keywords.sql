-- Keyword strategy per product: one focus keyword + secondary / long-tail keywords.
alter table public.products
  add column if not exists seo_focus_keyword text check (seo_focus_keyword is null or char_length(seo_focus_keyword) <= 100),
  add column if not exists seo_keywords text[] not null default '{}' check (cardinality(seo_keywords) <= 15);

-- Keyword proposals are stored as JSON text: {"focus": "...", "keywords": ["..."]}.
alter table public.seo_proposals drop constraint if exists seo_proposals_field_name_check;
alter table public.seo_proposals
  add constraint seo_proposals_field_name_check check (field_name in ('seo_title', 'seo_description', 'seo_keywords'));
