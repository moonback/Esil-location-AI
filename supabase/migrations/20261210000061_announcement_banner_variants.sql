-- Five selectable visual styles for the public announcement banner.
alter table public.company_settings
  add column if not exists announcement_variant text not null default 'classic'
  check (announcement_variant in ('classic', 'elegant', 'promo', 'info', 'gradient'));
