-- Atomic creation of a draft quote from a request, used after an explicit admin approval.
create or replace function public.eric_create_quote_draft(p_request_id uuid)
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

  select * into req from public.quote_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if req.status in ('confirmed','cancelled','rejected','declined') then
    raise exception 'REQUEST_NOT_ELIGIBLE';
  end if;
  if exists (
    select 1 from public.quotes
     where quote_request_id = req.id and status in ('draft','sent','accepted')
  ) then raise exception 'ACTIVE_QUOTE_EXISTS'; end if;

  select * into cfg from public.company_settings where id = 1;
  if not found then raise exception 'COMPANY_SETTINGS_NOT_FOUND'; end if;

  insert into public.quotes (
    quote_request_id, user_id, start_date, end_date, valid_until,
    delivery_fee_cents, conditions, created_by
  ) values (
    req.id, req.user_id, req.start_date, req.end_date,
    current_date + cfg.quote_validity_days,
    cfg.delivery_fee_cents, cfg.quote_default_conditions, (select auth.uid())
  ) returning id into v_quote_id;

  insert into public.quote_items_pricing (
    quote_id, product_id, label, quantity, unit_price_cents, days, sort_order
  )
  select v_quote_id, product_id, product_name, quantity, daily_price_cents, days,
         (row_number() over (order by created_at, id) - 1)::integer
    from public.quote_items
   where quote_request_id = req.id;

  return v_quote_id;
end;
$$;
revoke execute on function public.eric_create_quote_draft(uuid) from public, anon;
grant execute on function public.eric_create_quote_draft(uuid) to authenticated;
