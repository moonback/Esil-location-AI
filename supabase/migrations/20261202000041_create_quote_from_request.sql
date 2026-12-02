-- ESIL-032: create a draft quote and its initial lines from a request in one transaction.
-- Same defaults as the former two-step server action (validity, delivery fee by delivery mode,
-- default conditions, creator). Unlike eric_create_quote_draft, it adds no eligibility guard:
-- the admin screen may create a new quote for any open request, as before.
-- SECURITY INVOKER: admin RLS and the quote triggers still apply; any error rolls everything back.
create or replace function public.create_quote_from_request(p_request_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  req public.quote_requests;
  cfg public.company_settings;
  v_quote_id uuid;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into req from public.quote_requests where id = p_request_id;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  select * into cfg from public.company_settings where id = 1;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;

  insert into public.quotes (
    quote_request_id, user_id, start_date, end_date, valid_until,
    delivery_fee_cents, conditions, created_by
  ) values (
    req.id, req.user_id, req.start_date, req.end_date,
    current_date + cfg.quote_validity_days,
    case when req.delivery_mode = 'pickup' then 0 else cfg.delivery_fee_cents end,
    cfg.quote_default_conditions, (select auth.uid())
  ) returning id into v_quote_id;

  -- Request lines share created_at (one transaction); ctid keeps their insertion order,
  -- which is the order the former action read them in.
  insert into public.quote_items_pricing (
    quote_id, product_id, label, quantity, unit_price_cents, days, sort_order
  )
  select v_quote_id, product_id, product_name, quantity, daily_price_cents, days,
         (row_number() over (order by created_at, ctid) - 1)::integer
    from public.quote_items
   where quote_request_id = req.id;

  return v_quote_id;
end;
$$;

revoke execute on function public.create_quote_from_request(uuid) from public, anon;
grant execute on function public.create_quote_from_request(uuid) to authenticated;
