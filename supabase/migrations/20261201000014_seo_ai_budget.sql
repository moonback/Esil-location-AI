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
    check (cost_status in ('reserved', 'reported', 'unknown_blocking')),
  created_at timestamptz not null default now()
);
create index seo_ai_usage_created_idx on public.seo_ai_usage (created_at desc);
create index seo_ai_usage_run_idx on public.seo_ai_usage (run_id);

alter table public.seo_ai_usage enable row level security;
revoke all on public.seo_ai_usage from anon, authenticated;
grant select on public.seo_ai_usage to authenticated;
grant all on public.seo_ai_usage to service_role;
create policy seo_ai_usage_admin_read on public.seo_ai_usage for select to authenticated
  using ((select private.is_admin()));
 
create or replace function public.reserve_seo_ai_usage(
  p_run_id uuid,
  p_product_id uuid,
  p_model text,
  p_max_cost_eur numeric
) returns uuid
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_budget numeric(8,2);
  v_spent numeric(12,8);
  v_usage_id uuid;
begin
  if auth.role() <> 'service_role' and not private.is_admin() then
    raise exception 'admin_required';
  end if;

  select monthly_ai_budget_eur into v_budget
  from public.seo_settings where id = 1 for update;

  select coalesce(sum(cost_eur), 0) into v_spent
  from public.seo_ai_usage
  where created_at >= date_trunc('month', now());

  if v_budget is null or p_max_cost_eur is null or p_max_cost_eur < 0 or v_spent + p_max_cost_eur > v_budget then
    return null;
  end if;

  -- Reserve the entire remaining budget while one request is in flight.
  -- This serializes concurrent manual/cron calls and fails closed on timeouts.
  insert into public.seo_ai_usage (
    run_id, product_id, model, cost_eur, cost_status
  ) values (
    p_run_id, p_product_id, p_model, v_budget - v_spent, 'reserved'
  ) returning id into v_usage_id;

  return v_usage_id;
end;
$function$;

create or replace function public.finalize_seo_ai_usage(
  p_usage_id uuid,
  p_cost_usd numeric,
  p_cost_eur numeric,
  p_usd_to_eur_rate numeric,
  p_input_tokens integer,
  p_output_tokens integer,
  p_cost_status text
) returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
begin
  if auth.role() <> 'service_role' and not private.is_admin() then
    raise exception 'admin_required';
  end if;
  if p_cost_status not in ('reported', 'unknown_blocking') then
    raise exception 'invalid_cost_status';
  end if;

  update public.seo_ai_usage
  set cost_usd = p_cost_usd,
      cost_eur = greatest(p_cost_eur, 0),
      usd_to_eur_rate = p_usd_to_eur_rate,
      input_tokens = p_input_tokens,
      output_tokens = p_output_tokens,
      cost_status = p_cost_status
  where id = p_usage_id and cost_status = 'reserved';

  if not found then
    raise exception 'usage_reservation_not_found';
  end if;
end;
$function$;

revoke all on function public.reserve_seo_ai_usage(uuid, uuid, text, numeric) from public;
revoke all on function public.finalize_seo_ai_usage(uuid, numeric, numeric, numeric, integer, integer, text) from public;
grant execute on function public.reserve_seo_ai_usage(uuid, uuid, text, numeric) to authenticated, service_role;
grant execute on function public.finalize_seo_ai_usage(uuid, numeric, numeric, numeric, integer, integer, text) to authenticated, service_role;
