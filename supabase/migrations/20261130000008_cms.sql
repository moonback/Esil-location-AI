-- ESIL-LOCATION — CMS (roadmap lot 1): block pages and blog posts with versions and scheduled publishing,
-- media library, FAQ, testimonials, announcement banner.
-- Drafts live in `pages.draft` and are admin-only; visitors only ever read published snapshots
-- through the `published_pages` view.

-- ---------------------------------------------------------------- blog categories
create table public.blog_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- pages & posts
create type public.page_kind as enum ('page', 'post');

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  kind public.page_kind not null default 'page',
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 160),
  -- { title, description, image, excerpt, blocks[] } — validated by the app (src/lib/cms/schema.ts).
  draft jsonb not null default '{}'::jsonb check (jsonb_typeof(draft) = 'object'),
  category_id uuid references public.blog_categories (id) on delete set null,
  author_id uuid references public.profiles (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, slug)
);
create trigger set_updated_at before update on public.pages for each row execute function private.set_updated_at();

-- Every publication is an immutable snapshot. The live one is the latest whose publish_at has passed,
-- so scheduling needs no cron and restoring = publishing an old snapshot again.
create table public.page_versions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages (id) on delete cascade,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  publish_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index page_versions_page_idx on public.page_versions (page_id, publish_at desc);

-- Runs with the owner's rights (bypasses RLS) on purpose: it exposes only live snapshots, never drafts.
create view public.published_pages as
select distinct on (p.id)
  p.id,
  p.kind,
  p.slug,
  v.content,
  v.publish_at as updated_at,
  (select min(v2.publish_at) from public.page_versions v2 where v2.page_id = p.id) as published_at,
  c.name as category_name,
  c.slug as category_slug,
  nullif(trim(concat_ws(' ', a.first_name, a.last_name)), '') as author_name
from public.pages p
join public.page_versions v on v.page_id = p.id and v.publish_at <= now()
left join public.blog_categories c on c.id = p.category_id
left join public.profiles a on a.id = p.author_id
where p.is_active
order by p.id, v.publish_at desc;

-- ---------------------------------------------------------------- media library
create table public.media (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  storage_path text not null unique,
  alt text not null check (char_length(trim(alt)) between 1 and 200),
  folder text not null default 'Général' check (char_length(folder) between 1 and 60),
  -- Focal point used as CSS object-position when the image is cropped by its frame.
  focus text not null default '50% 50%' check (focus ~ '^(100|[0-9]{1,2})% (100|[0-9]{1,2})%$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index media_folder_idx on public.media (folder, created_at desc);

-- ---------------------------------------------------------------- FAQ
create table public.faq_items (
  id uuid primary key default gen_random_uuid(),
  theme text not null check (char_length(theme) between 1 and 80),
  question text not null check (char_length(question) between 1 and 300),
  answer text not null check (char_length(answer) between 1 and 4000),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index faq_items_theme_idx on public.faq_items (theme, sort_order);
create trigger set_updated_at before update on public.faq_items for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- testimonials
create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(author_name) between 1 and 120),
  author_context text check (char_length(author_context) <= 160),
  quote text not null check (char_length(quote) between 1 and 1000),
  rating smallint check (rating between 1 and 5),
  consent_on date,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A testimonial is only ever published with the customer's recorded consent.
  constraint testimonials_consent_check check (not is_published or consent_on is not null)
);
create trigger set_updated_at before update on public.testimonials for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- announcement banner
alter table public.company_settings
  add column announcement_text text check (char_length(announcement_text) <= 200),
  add column announcement_link text check (char_length(announcement_link) <= 300),
  add column announcement_starts_on date,
  add column announcement_ends_on date,
  add constraint company_settings_announcement_dates_check
    check (announcement_ends_on is null or announcement_starts_on is null or announcement_ends_on >= announcement_starts_on);

-- ---------------------------------------------------------------- privileges & RLS
alter table public.blog_categories enable row level security;
alter table public.pages enable row level security;
alter table public.page_versions enable row level security;
alter table public.media enable row level security;
alter table public.faq_items enable row level security;
alter table public.testimonials enable row level security;

revoke all on public.blog_categories, public.pages, public.page_versions, public.media,
  public.faq_items, public.testimonials, public.published_pages from anon, authenticated;
grant select on public.blog_categories, public.faq_items, public.testimonials, public.published_pages to anon;
grant select on public.published_pages to authenticated;
grant select, insert, update, delete on public.blog_categories, public.pages, public.page_versions,
  public.media, public.faq_items, public.testimonials to authenticated;
grant all on public.blog_categories, public.pages, public.page_versions, public.media,
  public.faq_items, public.testimonials, public.published_pages to service_role;

create policy blog_categories_read on public.blog_categories for select to anon, authenticated using (true);
create policy blog_categories_admin on public.blog_categories for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy pages_admin on public.pages for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy page_versions_admin on public.page_versions for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy media_admin on public.media for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy faq_items_read on public.faq_items for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy faq_items_admin on public.faq_items for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy testimonials_read on public.testimonials for select to anon, authenticated
  using (is_published or (select private.is_admin()));
create policy testimonials_admin on public.testimonials for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------- home page (seeded here so production has it)
with home as (
  insert into public.pages (kind, slug, draft)
  values ('page', 'accueil', $json${
    "title": "Location de matériel événementiel",
    "description": "Location de matériel haut de gamme pour vos mariages, séminaires, soirées et réceptions : mobilier, sonorisation, éclairage, chapiteaux et arts de la table.",
    "image": null,
    "excerpt": "",
    "blocks": [
      {"id": "hero", "type": "hero", "anchor": "", "eyebrow": "Location événementielle",
       "title": "Donnez vie à vos événements avec *ESIL-LOCATION*",
       "text": "Location de matériel haut de gamme pour vos mariages, séminaires, soirées et réceptions.",
       "image": {"url": "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=2000&q=75", "alt": "Salle de réception dressée, tables rondes et lustres", "focus": "50% 50%"},
       "primary_label": "Découvrir notre catalogue", "primary_href": "/catalogue",
       "secondary_label": "Demander un devis", "secondary_href": "/demande-de-devis"},
      {"id": "strip", "type": "categories", "anchor": "", "title": "", "variant": "strip", "limit": 8, "link_label": "", "link_href": ""},
      {"id": "cats", "type": "categories", "anchor": "", "title": "Nos catégories", "variant": "grid", "limit": 6, "link_label": "Voir toutes les catégories", "link_href": "/categories"},
      {"id": "featured", "type": "products", "anchor": "", "title": "Nos produits populaires", "source": "featured", "category": "", "product_ids": [], "limit": 8, "link_label": "Voir tout le catalogue", "link_href": "/catalogue"},
      {"id": "steps", "type": "features", "anchor": "fonctionnement", "title": "Comment ça marche ?", "variant": "steps", "items": [
        {"title": "Découvrez notre catalogue", "text": "Ajoutez le matériel souhaité à votre panier.", "icon": "check"},
        {"title": "Réservez vos dates", "text": "Une période pour tout le panier, disponibilités vérifiées.", "icon": "check"},
        {"title": "Demandez un devis", "text": "Précisez votre événement et l'adresse de livraison.", "icon": "check"},
        {"title": "Recevez votre devis", "text": "Acceptez-le en ligne : la location est confirmée.", "icon": "check"}]},
      {"id": "benefits", "type": "features", "anchor": "", "title": "Nos engagements", "variant": "icons", "items": [
        {"title": "Qualité garantie", "text": "Matériel contrôlé avant chaque location.", "icon": "shield"},
        {"title": "Conseil personnalisé", "text": "Chaque demande est étudiée individuellement.", "icon": "messages"},
        {"title": "Livraison possible", "text": "Frais indiqués clairement sur le devis.", "icon": "truck"},
        {"title": "Suivi en ligne", "text": "Demandes, devis PDF et statuts dans votre espace.", "icon": "headset"}]},
      {"id": "about", "type": "text", "anchor": "a-propos", "eyebrow": "À propos d'ESIL-LOCATION",
       "title": "Votre partenaire événementiel de confiance",
       "body": "Particuliers comme professionnels, vous trouvez chez nous l'ensemble du matériel nécessaire à une réception : de la chaise au chapiteau, de la sonorisation à la vaisselle.\n\nChaque demande est étudiée individuellement : nous vérifions les disponibilités sur vos dates et vous transmettons un devis détaillé, frais de livraison et conditions compris.",
       "image": {"url": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=2000&q=75", "alt": "Longue table de réception dressée avec fleurs et verrerie", "focus": "50% 50%"},
       "image_side": "left", "cta_label": "Nous contacter", "cta_href": "/contact"}
    ]
  }$json$::jsonb)
  returning id, draft
)
insert into public.page_versions (page_id, content) select id, draft from home;
