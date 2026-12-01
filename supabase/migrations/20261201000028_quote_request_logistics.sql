-- Preferred delivery/pickup hours and site access details given by the customer on the quote request.

alter table public.quote_requests
  add column delivery_time time,
  add column return_time time,
  add column access_floor smallint check (access_floor between -5 and 99),
  add column access_lift text check (access_lift in ('none', 'elevator', 'freight')),
  add column access_easy boolean,
  add column access_wide_door boolean,
  add column access_stairs boolean;

-- ---------------------------------------------------------------- quote request: new logistics arguments
drop function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb, text);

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
  p_delivery_mode text default 'delivery',
  p_delivery_time time default null,
  p_return_time time default null,
  p_access_floor smallint default null,
  p_access_lift text default null,
  p_access_easy boolean default null,
  p_access_wide_door boolean default null,
  p_access_stairs boolean default null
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
  v_delivery boolean := coalesce(p_delivery_mode, 'delivery') <> 'pickup';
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

  -- Site access only matters when we deliver.
  insert into public.quote_requests (
    user_id, first_name, last_name, email, phone, event_type, event_address,
    delivery_mode, delivery_address, start_date, end_date, comment,
    delivery_time, return_time, access_floor, access_lift, access_easy, access_wide_door, access_stairs
  ) values (
    (select auth.uid()), trim(p_first_name), trim(p_last_name), lower(trim(p_email)), trim(p_phone),
    trim(p_event_type), trim(p_event_address), coalesce(p_delivery_mode, 'delivery'),
    case when v_delivery then nullif(trim(p_delivery_address), '') end,
    p_start_date, p_end_date, nullif(trim(p_comment), ''),
    p_delivery_time, p_return_time,
    case when v_delivery then p_access_floor end,
    case when v_delivery then nullif(p_access_lift, '') end,
    case when v_delivery then p_access_easy end,
    case when v_delivery then p_access_wide_door end,
    case when v_delivery then p_access_stairs end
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

revoke execute on function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb, text, time, time, smallint, text, boolean, boolean, boolean) from public;
grant execute on function public.submit_quote_request(text, text, text, text, text, text, text, date, date, text, jsonb, text, time, time, smallint, text, boolean, boolean, boolean) to anon, authenticated, service_role;
