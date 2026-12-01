-- Per-product switch for the duration grid (migration 029): when off, the product is billed every day.
-- Mirrored in src/lib/pricing.ts (lineBilledDays).

alter table public.products
  add column degressive_pricing boolean not null default true;

-- Lines without a product (custom lines on admin quotes) follow the grid.
create or replace function private.set_billed_days()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.days is distinct from old.days or new.product_id is distinct from old.product_id then
    new.billed_days := case
      when exists (select 1 from public.products p where p.id = new.product_id and not p.degressive_pricing)
        then new.days
      else coalesce(private.billed_days(new.days), new.days)
    end;
  end if;
  return new;
end;
$$;
