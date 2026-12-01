-- Monthly OpenRouter budget and auditable per-request usage.
alter table public.seo_settings
  add column monthly_ai_budget_eur numeric(8,2) not null default 5.00
  check (monthly_ai_budget_eur between 0 and 1000);

create table public.seo_ai_usage (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.seo_runs(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  model text not null,
  cost_usd numeric(12,8),
  cost_eur numeric(12,8) not null,
  usd_to_eur_rate numeric(12,8),
  input_tokens integer,
  output_tokens integer,
  cost_status text not null default 'reported'
    check (cost_status in ('reported', 'unknown_blocking')),
  created_at timestamptz not null default now()
);
create index seo_ai_usage_created_idx on public.seo_ai_usage (created_at desc);
create index seo_ai_usage_run_idx on public.seo_ai_usage (run_id);

alter table public.seo_ai_usage enable row level security;
revoke all on public.seo_ai_usage from anon, authenticated;
grant select, insert on public.seo_ai_usage to authenticated;
grant all on public.seo_ai_usage to service_role;
create policy seo_ai_usage_admin_read on public.seo_ai_usage for select to authenticated
  using ((select private.is_admin()));
create policy seo_ai_usage_admin_insert on public.seo_ai_usage for insert to authenticated
  with check ((select private.is_admin()));
