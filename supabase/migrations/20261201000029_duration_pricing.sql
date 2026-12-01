-- Degressive pricing by rental length: a line costs quantity × daily price × billed days, where
-- billed days come from a global grid set in Admin › Paramètres (duration coefficients).
-- The same rule lives in src/lib/pricing.ts (billedDays): keep both in sync.

-- ---------------------------------------------------------------- grid
-- Grid g[i] = billed days for a rental of i days. g[1] = 1, and each extra day adds more than 0 and at
-- most 1 billed day, so a longer rental never costs less in total and never more than full price.
create function private.valid_duration_grid(g numeric[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(g) between 1 and 366
     and array_position(g, null) is null
     and g[1] = 1
     and not exists (
       select 1 from generate_subscripts(g, 1) i
        where i > 1 and (g[i] - g[i - 1] <= 0 or g[i] - g[i - 1] > 1)
     );
$$;

alter table public.company_settings
  add column duration_coefficients numeric(6,2)[] not null default '{1,1.5,2,2.5,3,3.25,3.5}'
    check (private.valid_duration_grid(duration_coefficients));

-- Beyond the grid, each extra day adds the grid's last step (a one-value grid bills every day).
create function private.billed_days(p_days integer)
returns numeric
language sql
stable
set search_path = ''
as $$
  select case
    when p_days <= cardinality(g) then g[p_days]
    else g[cardinality(g)] + (p_days - cardinality(g)) * (g[cardinality(g)] - coalesce(g[cardinality(g) - 1], 0))
  end
  from (select duration_coefficients as g from public.company_settings where id = 1) s;
$$;

grant execute on function private.billed_days(integer) to anon, authenticated, service_role;

-- ---------------------------------------------------------------- lines
-- billed_days is null on lines written before this migration: they keep their old total (× days).
alter table public.quote_items add column billed_days numeric(7,2) check (billed_days > 0);
alter table public.quote_items drop column line_total_cents;
alter table public.quote_items add column line_total_cents bigint generated always as
  (round(quantity::bigint * daily_price_cents * coalesce(billed_days, days))::bigint) stored;

alter table public.quote_items_pricing add column billed_days numeric(7,2) check (billed_days > 0);
alter table public.quote_items_pricing drop column line_total_cents;
alter table public.quote_items_pricing add column line_total_cents bigint generated always as
  (round(quantity::bigint * unit_price_cents * coalesce(billed_days, days))::bigint) stored;

-- Every writer (submit_quote_request, save_quote, eric_create_quote_draft, createQuoteFromRequest)
-- gets billed days from the current grid without passing them.
-- shortcut: a quote prefilled after the grid changed uses the new grid, not the request's; store
-- the request's billed_days on the quote lines if that ever matters.
create function private.set_billed_days()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.days is distinct from old.days then
    new.billed_days := coalesce(private.billed_days(new.days), new.days);
  end if;
  return new;
end;
$$;

create trigger quote_items_billed_days
  before insert or update on public.quote_items
  for each row execute function private.set_billed_days();

create trigger quote_items_pricing_billed_days
  before insert or update on public.quote_items_pricing
  for each row execute function private.set_billed_days();
