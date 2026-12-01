-- ESIL-LOCATION — RPC entry points. Each one re-reads prices, stock and statuses from the database.

-- ---------------------------------------------------------------- quote request (guests and customers)
create or replace function public.submit_quote_request(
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
  p_items jsonb -- [{ "product_id": uuid, "quantity": int }]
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
    delivery_address, start_date, end_date, comment
  ) values (
    (select auth.uid()), trim(p_first_name), trim(p_last_name), lower(trim(p_email)), trim(p_phone),
    trim(p_event_type), trim(p_event_address), nullif(trim(p_delivery_address), ''),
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

-- ---------------------------------------------------------------- availability (no rental details exposed)
create or replace function public.product_availability(p_product_ids uuid[], p_start date, p_end date)
returns table (product_id uuid, stock_quantity integer, available integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start > 366 then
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

-- ---------------------------------------------------------------- quotes by secret token (guests and customers)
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
      'delivery_address', r.delivery_address
    )
  )
  from public.quotes q
  join public.quote_requests r on r.id = q.quote_request_id
  where q.public_token = p_token and q.status <> 'draft';
$$;

create or replace function public.respond_to_quote(p_token uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.quotes;
  v_status public.quote_status;
begin
  select * into q from public.quotes where public_token = p_token for update;
  if not found or q.status = 'draft' then
    raise exception 'QUOTE_NOT_FOUND';
  end if;
  if q.status <> 'sent' then
    raise exception 'QUOTE_NOT_PENDING';
  end if;
  if q.valid_until < current_date then
    raise exception 'QUOTE_EXPIRED';
  end if;
  v_status := case when p_accept then 'accepted' else 'refused' end;
  update public.quotes set status = v_status where id = q.id;
  return jsonb_build_object('quote_id', q.id, 'status', v_status);
end;
$$;

-- ---------------------------------------------------------------- rental confirmation (admin)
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

  insert into public.rentals (quote_id, quote_request_id, user_id, start_date, end_date, delivery_address, created_by)
  values (q.id, q.quote_request_id, q.user_id, q.start_date, q.end_date,
          coalesce(r.delivery_address, r.event_address), (select auth.uid()))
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

-- ---------------------------------------------------------------- execute privileges
revoke execute on function public.make_number(text, regclass) from public, anon;
grant execute on function public.make_number(text, regclass) to authenticated, service_role;

revoke execute on function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb) from public;
grant execute on function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb) to anon, authenticated, service_role;

revoke execute on function public.product_availability(uuid[], date, date) from public;
grant execute on function public.product_availability(uuid[], date, date) to anon, authenticated, service_role;

revoke execute on function public.get_quote_by_token(uuid) from public;
grant execute on function public.get_quote_by_token(uuid) to anon, authenticated, service_role;

revoke execute on function public.respond_to_quote(uuid, boolean) from public;
grant execute on function public.respond_to_quote(uuid, boolean) to anon, authenticated, service_role;

revoke execute on function public.confirm_rental(uuid) from public, anon;
grant execute on function public.confirm_rental(uuid) to authenticated, service_role;
