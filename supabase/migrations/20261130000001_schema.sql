-- ESIL-LOCATION — core schema. Prices are integer cents; rental dates are inclusive `date` values.

create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;

-- ---------------------------------------------------------------- helpers
create or replace function public.make_number(prefix text, seq regclass)
returns text
language sql
volatile
set search_path = ''
as $$
  select prefix || '-' || to_char(now(), 'YYYY') || '-' || lpad(nextval(seq)::text, 6, '0');
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- enums
create type public.user_role as enum ('customer', 'admin');
create type public.quote_request_status as enum (
  'pending', 'in_review', 'quoted', 'accepted', 'declined', 'rejected', 'confirmed', 'cancelled'
);
create type public.quote_status as enum ('draft', 'sent', 'accepted', 'refused', 'cancelled');
create type public.rental_status as enum (
  'confirmed', 'preparing', 'delivered', 'returned', 'closed', 'cancelled'
);
create type public.stock_movement_reason as enum ('initial', 'adjustment', 'rental_out', 'rental_return');
create type public.notification_status as enum ('pending', 'sent', 'failed', 'skipped');

create sequence public.quote_request_number_seq;
create sequence public.quote_number_seq;
create sequence public.rental_number_seq;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'customer',
  email text not null,
  first_name text check (char_length(first_name) <= 100),
  last_name text check (char_length(last_name) <= 100),
  phone text check (char_length(phone) <= 30),
  company text check (char_length(company) <= 160),
  address text check (char_length(address) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);
create index profiles_email_idx on public.profiles (lower(email));

-- ---------------------------------------------------------------- catalog
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text check (char_length(description) <= 1000),
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_sort_idx on public.categories (sort_order, name);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_description text check (char_length(short_description) <= 300),
  description text check (char_length(description) <= 5000),
  -- [{ "label": "Dimensions", "value": "180 x 75 cm" }, ...]
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  daily_price_cents integer not null check (daily_price_cents between 0 and 100000000),
  stock_quantity integer not null default 0 check (stock_quantity between 0 and 100000),
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_active_price_idx on public.products (is_active, daily_price_cents);
create index products_featured_idx on public.products (is_featured) where is_featured;
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null,
  storage_path text,
  alt text check (char_length(alt) <= 200),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- ---------------------------------------------------------------- quote requests
create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  request_number text not null unique
    default public.make_number('DEM', 'public.quote_request_number_seq'),
  user_id uuid references public.profiles (id) on delete set null,
  first_name text not null check (char_length(first_name) between 1 and 100),
  last_name text not null check (char_length(last_name) between 1 and 100),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone text not null check (char_length(phone) between 6 and 30),
  event_type text not null check (char_length(event_type) between 1 and 100),
  event_address text not null check (char_length(event_address) between 1 and 300),
  delivery_address text check (char_length(delivery_address) <= 300),
  start_date date not null,
  end_date date not null,
  comment text check (char_length(comment) <= 2000),
  estimated_total_cents bigint not null default 0 check (estimated_total_cents >= 0),
  status public.quote_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quote_requests_dates_check check (end_date >= start_date)
);
create index quote_requests_user_idx on public.quote_requests (user_id);
create index quote_requests_status_idx on public.quote_requests (status);
create index quote_requests_created_idx on public.quote_requests (created_at desc);
create index quote_requests_email_idx on public.quote_requests (lower(email));

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid not null references public.quote_requests (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity between 1 and 100000),
  daily_price_cents integer not null check (daily_price_cents >= 0),
  days integer not null check (days between 1 and 366),
  line_total_cents bigint generated always as (quantity::bigint * daily_price_cents * days) stored,
  created_at timestamptz not null default now()
);
create index quote_items_request_idx on public.quote_items (quote_request_id);
create index quote_items_product_idx on public.quote_items (product_id);

-- Internal admin notes, kept apart so customers can never read them through RLS.
create table public.quote_request_notes (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid not null references public.quote_requests (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index quote_request_notes_request_idx on public.quote_request_notes (quote_request_id, created_at);

-- ---------------------------------------------------------------- quotes
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number text not null unique default public.make_number('DEV', 'public.quote_number_seq'),
  quote_request_id uuid not null references public.quote_requests (id) on delete restrict,
  user_id uuid references public.profiles (id) on delete set null,
  public_token uuid not null unique default gen_random_uuid(),
  status public.quote_status not null default 'draft',
  issue_date date not null default current_date,
  valid_until date not null,
  start_date date not null,
  end_date date not null,
  delivery_fee_cents integer not null default 0 check (delivery_fee_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  extra_fees_cents integer not null default 0 check (extra_fees_cents >= 0),
  extra_fees_label text check (char_length(extra_fees_label) <= 120),
  subtotal_cents bigint not null default 0 check (subtotal_cents >= 0),
  total_cents bigint not null default 0,
  conditions text check (char_length(conditions) <= 5000),
  notes text check (char_length(notes) <= 3000),
  sent_at timestamptz,
  responded_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quotes_dates_check check (end_date >= start_date),
  constraint quotes_validity_check check (valid_until >= issue_date),
  constraint quotes_total_check check (total_cents >= 0)
);
create index quotes_request_idx on public.quotes (quote_request_id);
create index quotes_user_idx on public.quotes (user_id);
create index quotes_status_idx on public.quotes (status);

create table public.quote_items_pricing (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  label text not null check (char_length(label) between 1 and 200),
  quantity integer not null check (quantity between 1 and 100000),
  unit_price_cents integer not null check (unit_price_cents between 0 and 100000000),
  days integer not null check (days between 1 and 366),
  line_total_cents bigint generated always as (quantity::bigint * unit_price_cents * days) stored,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index quote_items_pricing_quote_idx on public.quote_items_pricing (quote_id, sort_order);
create index quote_items_pricing_product_idx on public.quote_items_pricing (product_id);

-- ---------------------------------------------------------------- rentals
create table public.rentals (
  id uuid primary key default gen_random_uuid(),
  rental_number text not null unique default public.make_number('LOC', 'public.rental_number_seq'),
  quote_id uuid not null unique references public.quotes (id) on delete restrict,
  quote_request_id uuid not null references public.quote_requests (id) on delete restrict,
  user_id uuid references public.profiles (id) on delete set null,
  start_date date not null,
  end_date date not null,
  status public.rental_status not null default 'confirmed',
  delivery_address text check (char_length(delivery_address) <= 300),
  notes text check (char_length(notes) <= 3000),
  prepared_at timestamptz,
  delivered_at timestamptz,
  returned_at timestamptz,
  closed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rentals_dates_check check (end_date >= start_date)
);
create index rentals_period_idx on public.rentals (start_date, end_date);
create index rentals_status_idx on public.rentals (status);
create index rentals_user_idx on public.rentals (user_id);
create index rentals_request_idx on public.rentals (quote_request_id);

create table public.rental_items (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity integer not null check (quantity between 1 and 100000),
  created_at timestamptz not null default now(),
  unique (rental_id, product_id)
);
create index rental_items_product_idx on public.rental_items (product_id);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  rental_id uuid references public.rentals (id) on delete set null,
  reason public.stock_movement_reason not null,
  quantity_delta integer not null,
  stock_after integer,
  note text check (char_length(note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index stock_movements_product_idx on public.stock_movements (product_id, created_at desc);

-- ---------------------------------------------------------------- settings & logs
create table public.company_settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'ESIL-LOCATION' check (char_length(company_name) between 1 and 160),
  logo_url text,
  address text,
  postal_code text,
  city text,
  phone text,
  email text,
  siret text check (siret is null or siret ~ '^[0-9]{14}$'),
  vat_number text,
  legal_notice text,
  rental_terms text,
  delivery_fee_cents integer not null default 0 check (delivery_fee_cents >= 0),
  quote_validity_days integer not null default 30 check (quote_validity_days between 1 and 365),
  quote_default_conditions text,
  quote_footer text,
  admin_notification_email text,
  updated_at timestamptz not null default now()
);
insert into public.company_settings (id) values (1);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  event text not null,
  entity_id uuid not null,
  recipient text not null,
  status public.notification_status not null default 'pending',
  provider_id text,
  error text,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event, entity_id, recipient)
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id uuid not null,
  changes jsonb not null,
  changed_by uuid,
  created_at timestamptz not null default now()
);
create index audit_log_record_idx on public.audit_log (table_name, record_id, created_at desc);

-- ---------------------------------------------------------------- updated_at triggers
create trigger set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.categories for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.products for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.quote_requests for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.quotes for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.rentals for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.company_settings for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.notification_log for each row execute function private.set_updated_at();
