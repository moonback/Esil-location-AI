-- Delivery or pickup/return at the Mantes-la-Ville depot, chosen by the customer on the quote request.

alter table public.quote_requests
  add column delivery_mode text not null default 'delivery' check (delivery_mode in ('delivery', 'pickup'));
alter table public.rentals
  add column delivery_mode text not null default 'delivery' check (delivery_mode in ('delivery', 'pickup'));

-- ---------------------------------------------------------------- quote request: new p_delivery_mode argument
drop function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb);

create function public.submit_quote_request(
  p_first_name text,
  p_last_name text,
  p_email text,
  p_phone text,
  p_event_type text,
  p_event_address text,
  p_delivery_address text,
  p_start_date date,
  p_end_date date,
  p_comment text,
  p_items jsonb, -- [{ "product_id": uuid, "quantity": int }]
  p_delivery_mode text default 'delivery'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_number text;
  v_days integer;
  v_total bigint;
  v_item record;
begin
  if p_start_date is null or p_end_date is null or p_start_date < current_date then
    raise exception 'INVALID_DATES: la date de début doit être aujourd''hui ou plus tard';
  end if;
  if p_end_date < p_start_date then
    raise exception 'INVALID_DATES: la date de fin précède la date de début';
  end if;
  v_days := p_end_date - p_start_date + 1;
  if v_days > 366 then
    raise exception 'INVALID_DATES: durée maximale de 366 jours';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) > 100 then
    raise exception 'TOO_MANY_ITEMS';
  end if;
  -- Each request triggers emails: cap anonymous volume per address (IP limits belong to the edge/proxy).
  if (select count(*) from public.quote_requests
       where lower(email) = lower(trim(p_email)) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'TOO_MANY_REQUESTS';
  end if;

  insert into public.quote_requests (
    user_id, first_name, last_name, email, phone, event_type, event_address,
    delivery_mode, delivery_address, start_date, end_date, comment
  ) values (
    (select auth.uid()), trim(p_first_name), trim(p_last_name), lower(trim(p_email)), trim(p_phone),
    trim(p_event_type), trim(p_event_address), coalesce(p_delivery_mode, 'delivery'),
    case when p_delivery_mode = 'pickup' then null else nullif(trim(p_delivery_address), '') end,
    p_start_date, p_end_date, nullif(trim(p_comment), '')
  )
  returning id, request_number into v_id, v_number;

  for v_item in
    select i.product_id,
           sum(i.quantity)::bigint as quantity,
           p.id as found_id,
           p.name,
           p.daily_price_cents,
           p.stock_quantity
      from jsonb_to_recordset(p_items) as i (product_id uuid, quantity integer)
      left join public.products p on p.id = i.product_id and p.is_active
     group by i.product_id, p.id, p.name, p.daily_price_cents, p.stock_quantity
  loop
    if v_item.found_id is null then
      raise exception 'PRODUCT_UNAVAILABLE';
    end if;
    if v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > v_item.stock_quantity then
      raise exception 'INVALID_QUANTITY: %', v_item.name;
    end if;
    insert into public.quote_items (quote_request_id, product_id, product_name, quantity, daily_price_cents, days)
    values (v_id, v_item.found_id, v_item.name, v_item.quantity, v_item.daily_price_cents, v_days);
  end loop;

  select coalesce(sum(line_total_cents), 0) into v_total
    from public.quote_items where quote_request_id = v_id;
  update public.quote_requests set estimated_total_cents = v_total where id = v_id;

  return jsonb_build_object('id', v_id, 'request_number', v_number, 'estimated_total_cents', v_total);
end;
$$;

revoke execute on function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb, text) from public;
grant execute on function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb, text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------- public quote page: expose the mode
create or replace function public.get_quote_by_token(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'quote', to_jsonb(q) - 'created_by',
    'items', coalesce((
      select jsonb_agg(to_jsonb(l) order by l.sort_order, l.created_at)
        from public.quote_items_pricing l where l.quote_id = q.id
    ), '[]'::jsonb),
    'client', jsonb_build_object(
      'request_number', r.request_number,
      'first_name', r.first_name,
      'last_name', r.last_name,
      'email', r.email,
      'phone', r.phone,
      'event_type', r.event_type,
      'event_address', r.event_address,
      'delivery_mode', r.delivery_mode,
      'delivery_address', r.delivery_address
    )
  )
  from public.quotes q
  join public.quote_requests r on r.id = q.quote_request_id
  where q.public_token = p_token and q.status <> 'draft';
$$;

-- ---------------------------------------------------------------- rental confirmation: carry the mode over
create or replace function public.confirm_rental(p_quote_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.quotes;
  r public.quote_requests;
  v_rental_id uuid;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into q from public.quotes where id = p_quote_id for update;
  if not found then
    raise exception 'QUOTE_NOT_FOUND';
  end if;
  if q.status <> 'accepted' then
    raise exception 'QUOTE_NOT_ACCEPTED';
  end if;
  if exists (select 1 from public.rentals where quote_id = q.id) then
    raise exception 'RENTAL_EXISTS';
  end if;
  if not exists (select 1 from public.quote_items_pricing where quote_id = q.id and product_id is not null) then
    raise exception 'NO_ITEMS';
  end if;

  select * into r from public.quote_requests where id = q.quote_request_id;

  insert into public.rentals (quote_id, quote_request_id, user_id, start_date, end_date, delivery_mode, delivery_address, created_by)
  values (q.id, q.quote_request_id, q.user_id, q.start_date, q.end_date, r.delivery_mode,
          case when r.delivery_mode = 'pickup' then null else coalesce(r.delivery_address, r.event_address) end,
          (select auth.uid()))
  returning id into v_rental_id;

  -- Row triggers lock each product (in product_id order) and reject any overbooking.
  insert into public.rental_items (rental_id, product_id, quantity)
  select v_rental_id, product_id, sum(quantity)
    from public.quote_items_pricing
   where quote_id = q.id and product_id is not null
   group by product_id
   order by product_id;

  update public.quote_requests set status = 'confirmed' where id = q.quote_request_id;
  return v_rental_id;
end;
$$;

-- ---------------------------------------------------------------- Eric draft quote: no delivery fee on pickup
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
    case when req.delivery_mode = 'pickup' then 0 else cfg.delivery_fee_cents end,
    cfg.quote_default_conditions, (select auth.uid())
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
