-- ESIL-LOCATION — navigation & catalogue (roadmap lot 2): sub-categories, category intro text,
-- admin-editable menus (mega menu + footer), configurable catalogue filters, floating contact button.

-- ---------------------------------------------------------------- sub-categories
alter table public.categories
  add column parent_id uuid references public.categories (id) on delete restrict,
  add column intro text check (char_length(intro) <= 10000);
create index categories_parent_idx on public.categories (parent_id);

-- A category can never become its own ancestor (a cycle would break every page that renders the tree),
-- and the tree stays at most three levels deep ("Mobilier > Lounge > Canapés") so it fits the menus.
create or replace function private.check_category_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_depth integer;
  v_cycle boolean;
begin
  if new.parent_id is null then
    return new;
  end if;
  with recursive up (id, depth) as (
    select new.parent_id, 1
    union all
    select c.parent_id, up.depth + 1
      from public.categories c
      join up on c.id = up.id
     where c.parent_id is not null and up.depth < 50
  )
  select max(depth), bool_or(id = new.id) into v_depth, v_cycle from up;
  if v_cycle then
    raise exception 'CATEGORY_CYCLE';
  end if;
  if v_depth >= 3 then
    raise exception 'CATEGORY_TOO_DEEP';
  end if;
  -- A category that has children cannot itself go below level 2.
  if v_depth >= 2 and exists (select 1 from public.categories where parent_id = new.id) then
    raise exception 'CATEGORY_TOO_DEEP';
  end if;
  return new;
end;
$$;

create trigger check_category_parent before insert or update of parent_id on public.categories
  for each row execute function private.check_category_parent();

-- ---------------------------------------------------------------- menus
create table public.menus (
  key text primary key check (key in ('main', 'footer')),
  -- Validated by the app (src/lib/cms/menu.ts).
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.menus for each row execute function private.set_updated_at();

alter table public.menus enable row level security;
revoke all on public.menus from anon, authenticated;
grant select on public.menus to anon;
grant select, insert, update, delete on public.menus to authenticated;
grant all on public.menus to service_role;
create policy menus_read on public.menus for select to anon, authenticated using (true);
create policy menus_admin on public.menus for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Seeded here (not in seed.sql) so production starts with today's navigation.
insert into public.menus (key, items) values
('main', $json$[
  {"id": "accueil", "label": "Accueil", "href": "/", "columns": [], "featured_product_ids": [], "promo": null},
  {"id": "catalogue", "label": "Catalogue", "href": "/catalogue", "columns": [
     {"title": "Nos univers", "category": "*", "links": []},
     {"title": "Raccourcis", "category": "", "links": [
        {"label": "Tout le catalogue", "href": "/catalogue"},
        {"label": "Toutes les catégories", "href": "/categories"},
        {"label": "Demander un devis", "href": "/demande-de-devis"}]}
   ], "featured_product_ids": [], "promo": null},
  {"id": "categories", "label": "Catégories", "href": "/categories", "columns": [], "featured_product_ids": [], "promo": null},
  {"id": "a-propos", "label": "À propos", "href": "/#a-propos", "columns": [], "featured_product_ids": [], "promo": null},
  {"id": "contact", "label": "Contact", "href": "/contact", "columns": [], "featured_product_ids": [], "promo": null}
]$json$::jsonb),
('footer', $json$[
  {"id": "navigation", "title": "Navigation", "links": [
     {"label": "Accueil", "href": "/"},
     {"label": "Catalogue", "href": "/catalogue"},
     {"label": "Demande de devis", "href": "/demande-de-devis"},
     {"label": "Blog", "href": "/blog"},
     {"label": "Questions fréquentes", "href": "/faq"},
     {"label": "Contact", "href": "/contact"},
     {"label": "Mon compte", "href": "/compte"}]}
]$json$::jsonb);

-- ---------------------------------------------------------------- catalogue filters & floating contact
alter table public.company_settings
  -- Product feature labels offered as catalogue filters, in display order (e.g. {Couleur, Capacité}).
  add column catalog_filters text[] not null default '{}' check (cardinality(catalog_filters) <= 8),
  -- { enabled, phone, whatsapp, booking_url, booking_label, days[1-7], start "HH:MM", end "HH:MM" } — validated by the app.
  add column floating_contact jsonb not null default '{"enabled": false}'::jsonb check (jsonb_typeof(floating_contact) = 'object');
