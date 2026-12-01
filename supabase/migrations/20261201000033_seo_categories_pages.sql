-- ESIL-LOCATION — SEO for category pages, plus audits of category and CMS pages.
-- Additive only: empty SEO fields keep the current automatic title/description.

alter table public.categories
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists seo_focus_keyword text,
  add constraint categories_seo_title_length check (seo_title is null or char_length(seo_title) between 1 and 70),
  add constraint categories_seo_description_length check (seo_description is null or char_length(seo_description) between 1 and 170),
  add constraint categories_seo_focus_keyword_length check (seo_focus_keyword is null or char_length(seo_focus_keyword) <= 100);

-- Audits now cover category pages and CMS pages/posts (findings only; proposals stay product-only).
alter table public.seo_page_audits drop constraint if exists seo_page_audits_page_type_check;
alter table public.seo_page_audits
  add constraint seo_page_audits_page_type_check check (page_type in ('product', 'category', 'page', 'post')),
  add column if not exists category_id uuid references public.categories (id) on delete set null,
  add column if not exists page_id uuid references public.pages (id) on delete set null;
create index if not exists seo_page_audits_type_idx on public.seo_page_audits (page_type, audited_at desc);
