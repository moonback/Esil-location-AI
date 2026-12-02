-- Per-product flat weekend rate: the product's price covers one weekend (pick-up Friday, return Monday),
-- so every line bills 1 day whatever its length. Weekday or longer rentals are priced by hand on the quote.
-- Mirrored in src/lib/pricing.ts (lineBilledDays, isWeekendPeriod).

alter table public.products
  add column weekend_pricing boolean not null default false;

-- Same trigger as migration 030, plus the weekend case first.
create or replace function private.set_billed_days()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.days is distinct from old.days or new.product_id is distinct from old.product_id then
    new.billed_days := case
      when exists (select 1 from public.products p where p.id = new.product_id and p.weekend_pricing)
        then 1
      when exists (select 1 from public.products p where p.id = new.product_id and not p.degressive_pricing)
        then new.days
      else coalesce(private.billed_days(new.days), new.days)
    end;
  end if;
  return new;
end;
$$;
