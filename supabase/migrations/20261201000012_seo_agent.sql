-- ESIL-LOCATION — SEO agent foundation.
-- The first version audits and proposes changes only; it never publishes automatically.

alter table public.products
  add column seo_title text,
  add column seo_description text,
  add constraint products_seo_title_length check (seo_title is null or char_length(seo_title) between 1 and 70),
  add constraint products_seo_description_length check (seo_description is null or char_length(seo_description) between 1 and 170);

create table public.seo_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  max_products_per_run integer not null default 25 check (max_products_per_run between 1 and 250),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

insert into public.seo_settings (id) values (1);

create table public.seo_runs (
  id uuid primary key default gen_random_uuid(),
  trigger_source text not null default 'manual' check (trigger_source in ('manual', 'cron')),
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed')),
  idempotency_key text not null unique,
  started_at timestamptz,
  finished_at timestamptz,
  products_discovered integer not null default 0 check (products_discovered >= 0),
  products_audited integer not null default 0 check (products_audited >= 0),
  findings_count integer not null default 0 check (findings_count >= 0),
  proposals_count integer not null default 0 check (proposals_count >= 0),
  error_message text,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index seo_runs_created_idx on public.seo_runs (created_at desc);
create index seo_runs_status_idx on public.seo_runs (status, created_at desc);

create table public.seo_page_audits (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.seo_runs(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  url text not null,
  page_type text not null default 'product' check (page_type in ('product')),
  http_status integer,
  indexable boolean not null default true,
  canonical_url text,
  observed_title text,
  observed_description text,
  observed_h1 text,
  score integer not null default 0 check (score between 0 and 100),
  source_hash text not null,
  findings jsonb not null default '[]'::jsonb,
  audited_at timestamptz not null default now(),
  unique (run_id, url)
);
create index seo_page_audits_product_idx on public.seo_page_audits (product_id, audited_at desc);
create index seo_page_audits_run_idx on public.seo_page_audits (run_id);

create table public.seo_proposals (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.seo_page_audits(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  field_name text not null check (field_name in ('seo_title', 'seo_description')),
  current_value text,
  proposed_value text not null check (char_length(proposed_value) between 1 and 300),
  rationale text not null check (char_length(rationale) between 1 and 1000),
  target_keyword text,
  confidence numeric(4,3) not null default 0.500 check (confidence between 0 and 1),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'critical')),
  source_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'applied', 'failed', 'superseded')),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  applied_at timestamptz,
  previous_value text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index seo_proposals_status_idx on public.seo_proposals (status, priority, created_at desc);
create index seo_proposals_product_idx on public.seo_proposals (product_id, created_at desc);

create table public.seo_agent_events (
  id bigint generated always as identity primary key,
  run_id uuid references public.seo_runs(id) on delete set null,
  event_type text not null check (char_length(event_type) between 1 and 80),
  status text not null default 'info' check (status in ('info', 'success', 'warning', 'error')),
  message text not null check (char_length(message) between 1 and 2000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index seo_agent_events_created_idx on public.seo_agent_events (created_at desc);

create trigger set_updated_at before update on public.seo_settings
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.seo_proposals
  for each row execute function private.set_updated_at();

-- New tables are private to administrators. System jobs use the server-only service role.
alter table public.seo_settings enable row level security;
alter table public.seo_runs enable row level security;
alter table public.seo_page_audits enable row level security;
alter table public.seo_proposals enable row level security;
alter table public.seo_agent_events enable row level security;

revoke all on public.seo_settings, public.seo_runs, public.seo_page_audits,
  public.seo_proposals, public.seo_agent_events from anon, authenticated;
grant select, insert, update, delete on public.seo_settings, public.seo_runs,
  public.seo_page_audits, public.seo_proposals, public.seo_agent_events to authenticated;
grant usage, select on sequence public.seo_agent_events_id_seq to authenticated;
grant all on public.seo_settings, public.seo_runs, public.seo_page_audits,
  public.seo_proposals, public.seo_agent_events to service_role;
grant usage, select on sequence public.seo_agent_events_id_seq to service_role;

create policy seo_settings_admin_all on public.seo_settings for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy seo_runs_admin_all on public.seo_runs for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy seo_page_audits_admin_all on public.seo_page_audits for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy seo_proposals_admin_all on public.seo_proposals for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy seo_agent_events_admin_all on public.seo_agent_events for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- SEO metadata is managed by the SEO workflow, not exposed as writable public data.
