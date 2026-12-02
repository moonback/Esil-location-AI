-- ESIL-031: both bounds are inclusive, so the limit is 366 days counted as end - start + 1
-- (same rule as submit_quote_request and src/lib/pricing.ts rentalDays). Body otherwise unchanged;
-- `create or replace` keeps the existing EXECUTE grants.
create or replace function public.product_availability(p_product_ids uuid[], p_start date, p_end date)
returns table (product_id uuid, stock_quantity integer, available integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start + 1 > 366 then
    raise exception 'INVALID_DATES';
  end if;
  if coalesce(array_length(p_product_ids, 1), 0) > 100 then
    raise exception 'TOO_MANY_ITEMS';
  end if;
  return query
    select p.id,
           p.stock_quantity,
           greatest(p.stock_quantity - private.peak_engaged(p.id, p_start, p_end), 0)
      from public.products p
     where p.id = any (p_product_ids) and p.is_active;
end;
$$;
