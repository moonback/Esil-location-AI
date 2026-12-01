-- ESIL-LOCATION — atomic quote save (header + lines) for the admin editor.
-- SECURITY INVOKER: RLS (admin only) and the draft-lock triggers still apply, all in one transaction.

create or replace function public.save_quote(p_quote_id uuid, p_header jsonb, p_lines jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 200 then
    raise exception 'INVALID_LINES';
  end if;

  -- Fees first set to 0 so that shrinking the lines never trips the total >= 0 check midway.
  update public.quotes
     set delivery_fee_cents = 0, extra_fees_cents = 0, discount_cents = 0
   where id = p_quote_id;
  if not found then
    raise exception 'QUOTE_NOT_FOUND';
  end if;

  delete from public.quote_items_pricing where quote_id = p_quote_id;

  insert into public.quote_items_pricing (quote_id, product_id, label, quantity, unit_price_cents, days, sort_order)
  select p_quote_id, l.product_id, l.label, l.quantity, l.unit_price_cents, l.days, (l.ord - 1)::integer
    from rows from (
           jsonb_to_recordset(p_lines) as (product_id uuid, label text, quantity integer, unit_price_cents integer, days integer)
         ) with ordinality as l (product_id, label, quantity, unit_price_cents, days, ord);

  update public.quotes
     set valid_until = (p_header ->> 'valid_until')::date,
         start_date = (p_header ->> 'start_date')::date,
         end_date = (p_header ->> 'end_date')::date,
         delivery_fee_cents = (p_header ->> 'delivery_fee_cents')::integer,
         discount_cents = (p_header ->> 'discount_cents')::integer,
         extra_fees_cents = (p_header ->> 'extra_fees_cents')::integer,
         extra_fees_label = nullif(p_header ->> 'extra_fees_label', ''),
         conditions = nullif(p_header ->> 'conditions', ''),
         notes = nullif(p_header ->> 'notes', '')
   where id = p_quote_id;
end;
$$;

revoke execute on function public.save_quote(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_quote(uuid, jsonb, jsonb) to authenticated;
