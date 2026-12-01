-- ESIL-LOCATION — business rules enforced in the database.

-- ---------------------------------------------------------------- roles
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- True for the database owner, the service role and admins. SECURITY DEFINER RPCs run as owner.
create or replace function private.is_privileged()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin') or private.is_admin();
$$;

-- ---------------------------------------------------------------- profiles
create or replace function private.link_guest_requests(p_user_id uuid, p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.quote_requests
     set user_id = p_user_id
   where user_id is null and lower(email) = lower(p_email);
  update public.quotes q
     set user_id = p_user_id
    from public.quote_requests r
   where q.quote_request_id = r.id and r.user_id = p_user_id and q.user_id is null;
  update public.rentals x
     set user_id = p_user_id
    from public.quote_requests r
   where x.quote_request_id = r.id and r.user_id = p_user_id and x.user_id is null;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    left(nullif(trim(new.raw_user_meta_data ->> 'first_name'), ''), 100),
    left(nullif(trim(new.raw_user_meta_data ->> 'last_name'), ''), 100),
    left(nullif(trim(new.raw_user_meta_data ->> 'phone'), ''), 30)
  );
  -- Guest requests are attached only once the address is proven to belong to the user.
  if new.email_confirmed_at is not null and new.email is not null then
    perform private.link_guest_requests(new.id, new.email);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.handle_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  if old.email_confirmed_at is null and new.email_confirmed_at is not null and new.email is not null then
    perform private.link_guest_requests(new.id, new.email);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_updated
  after update on auth.users
  for each row execute function private.handle_user_updated();

create or replace function private.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_privileged() then
    if new.role is distinct from old.role then
      raise exception 'FORBIDDEN: modification du rôle interdite' using errcode = '42501';
    end if;
    new.email := old.email; -- synced from auth.users only
  end if;
  return new;
end;
$$;

create trigger guard_profile_update
  before update on public.profiles
  for each row execute function private.guard_profile_update();

-- ---------------------------------------------------------------- audit trail
-- Usage: create trigger ... execute function private.audit_changes('col_a', 'col_b')
create or replace function private.audit_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  col text;
  diff jsonb := '{}'::jsonb;
  o jsonb := to_jsonb(old);
  n jsonb := to_jsonb(new);
begin
  foreach col in array tg_argv loop
    if o -> col is distinct from n -> col then
      diff := diff || jsonb_build_object(col, jsonb_build_object('from', o -> col, 'to', n -> col));
    end if;
  end loop;
  if diff <> '{}'::jsonb then
    insert into public.audit_log (table_name, record_id, changes, changed_by)
    values (tg_table_name, new.id, diff, (select auth.uid()));
  end if;
  return new;
end;
$$;

create trigger audit_changes after update on public.quote_requests
  for each row execute function private.audit_changes('status');
create trigger audit_changes after update on public.quotes
  for each row execute function private.audit_changes('status', 'valid_until');
create trigger audit_changes after update on public.rentals
  for each row execute function private.audit_changes('status', 'start_date', 'end_date');
create trigger audit_changes after update on public.products
  for each row execute function private.audit_changes('daily_price_cents', 'is_active', 'stock_quantity');
create trigger audit_changes after update on public.profiles
  for each row execute function private.audit_changes('role');

-- ---------------------------------------------------------------- stock movements (catalog)
create or replace function private.log_stock_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.stock_quantity <> 0 then
      insert into public.stock_movements (product_id, reason, quantity_delta, stock_after, created_by)
      values (new.id, 'initial', new.stock_quantity, new.stock_quantity, (select auth.uid()));
    end if;
  elsif new.stock_quantity <> old.stock_quantity then
    insert into public.stock_movements (product_id, reason, quantity_delta, stock_after, created_by)
    values (new.id, 'adjustment', new.stock_quantity - old.stock_quantity, new.stock_quantity, (select auth.uid()));
  end if;
  return new;
end;
$$;

create trigger log_stock_change
  after insert or update of stock_quantity on public.products
  for each row execute function private.log_stock_change();

-- ---------------------------------------------------------------- availability
-- Highest number of units engaged on any single day of [p_start, p_end] (inclusive).
-- Only confirmed / preparing / delivered rentals hold stock; quote requests never do.
create or replace function private.peak_engaged(p_product_id uuid, p_start date, p_end date)
returns integer
language sql
volatile -- must see rows committed by concurrent transactions after the caller's row lock
security definer
set search_path = ''
as $$
  select coalesce(max(day_total), 0)::integer
  from (
    select d.day, sum(ri.quantity) as day_total
    from generate_series(p_start::timestamp, p_end::timestamp, interval '1 day') as d (day)
    join public.rentals r
      on d.day::date between r.start_date and r.end_date
     and r.start_date <= p_end and r.end_date >= p_start
     and r.status in ('confirmed', 'preparing', 'delivered')
    join public.rental_items ri on ri.rental_id = r.id and ri.product_id = p_product_id
    group by d.day
  ) t;
$$;

create or replace function private.assert_product_availability(p_product_id uuid, p_start date, p_end date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock integer;
  v_name text;
  v_peak integer;
begin
  -- Row lock serialises concurrent confirmations of the same product.
  select stock_quantity, name into v_stock, v_name
    from public.products where id = p_product_id
    for update;
  if not found then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;
  v_peak := private.peak_engaged(p_product_id, p_start, p_end);
  if v_peak > v_stock then
    raise exception 'STOCK_CONFLICT: % (stock %, besoin au pic %)', v_name, v_stock, v_peak
      using errcode = 'P0001';
  end if;
end;
$$;

-- Lowering a product's stock must not leave current or future rentals overbooked.
create or replace function private.guard_stock_decrease()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_end date;
  v_peak integer;
begin
  if new.stock_quantity < old.stock_quantity then
    select max(r.end_date) into v_end
      from public.rental_items ri
      join public.rentals r on r.id = ri.rental_id
     where ri.product_id = new.id
       and r.status in ('confirmed', 'preparing', 'delivered')
       and r.end_date >= current_date;
    if v_end is not null then
      v_peak := private.peak_engaged(new.id, current_date, v_end);
      if v_peak > new.stock_quantity then
        raise exception 'STOCK_CONFLICT: % (nouveau stock %, déjà engagé au pic %)', new.name, new.stock_quantity, v_peak
          using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_stock_decrease
  before update of stock_quantity on public.products
  for each row execute function private.guard_stock_decrease();

-- ---------------------------------------------------------------- rentals
create or replace function private.rental_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status = 'confirmed' and new.status in ('preparing', 'delivered', 'cancelled')) or
      (old.status = 'preparing' and new.status in ('confirmed', 'delivered', 'cancelled')) or
      (old.status = 'delivered' and new.status = 'returned') or
      (old.status = 'returned' and new.status = 'closed')
    ) then
      raise exception 'INVALID_TRANSITION: % -> %', old.status, new.status;
    end if;
    case new.status
      when 'preparing' then new.prepared_at := now();
      when 'delivered' then new.delivered_at := now();
      when 'returned' then new.returned_at := now();
      when 'closed' then new.closed_at := now();
      else null;
    end case;
  end if;
  if old.status not in ('confirmed', 'preparing')
     and (new.start_date <> old.start_date or new.end_date <> old.end_date) then
    raise exception 'RENTAL_LOCKED: dates modifiables uniquement avant la livraison';
  end if;
  return new;
end;
$$;

create trigger rental_before_update
  before update on public.rentals
  for each row execute function private.rental_before_update();

create or replace function private.rental_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product uuid;
begin
  if new.status in ('confirmed', 'preparing', 'delivered')
     and (new.start_date <> old.start_date
          or new.end_date <> old.end_date
          or old.status not in ('confirmed', 'preparing', 'delivered')) then
    for v_product in
      select product_id from public.rental_items where rental_id = new.id order by product_id
    loop
      perform private.assert_product_availability(v_product, new.start_date, new.end_date);
    end loop;
  end if;

  if new.status is distinct from old.status and new.status in ('delivered', 'returned') then
    insert into public.stock_movements (product_id, rental_id, reason, quantity_delta, note, created_by)
    select ri.product_id,
           new.id,
           case when new.status = 'delivered' then 'rental_out' else 'rental_return' end::public.stock_movement_reason,
           case when new.status = 'delivered' then -ri.quantity else ri.quantity end,
           new.rental_number,
           (select auth.uid())
      from public.rental_items ri
     where ri.rental_id = new.id;
  end if;
  return new;
end;
$$;

create trigger rental_after_update
  after update of start_date, end_date, status on public.rentals
  for each row execute function private.rental_after_update();

create or replace function private.rental_items_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.rentals;
begin
  select * into r from public.rentals where id = coalesce(new.rental_id, old.rental_id);
  if not found then
    return coalesce(new, old); -- parent being deleted
  end if;
  if r.status not in ('confirmed', 'preparing') then
    raise exception 'RENTAL_LOCKED: matériel modifiable uniquement avant la livraison';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger rental_items_guard
  before insert or update or delete on public.rental_items
  for each row execute function private.rental_items_guard();

create or replace function private.enforce_rental_item_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.rentals;
begin
  select * into r from public.rentals where id = new.rental_id;
  if r.status in ('confirmed', 'preparing', 'delivered') then
    perform private.assert_product_availability(new.product_id, r.start_date, r.end_date);
  end if;
  return null;
end;
$$;

create trigger enforce_rental_item_stock
  after insert or update of quantity, product_id on public.rental_items
  for each row execute function private.enforce_rental_item_stock();

-- ---------------------------------------------------------------- quotes
create or replace function private.quote_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      if not (
        (old.status = 'draft' and new.status in ('sent', 'cancelled')) or
        (old.status = 'sent' and new.status in ('accepted', 'refused', 'draft', 'cancelled')) or
        (old.status = 'refused' and new.status in ('draft', 'cancelled')) or
        (old.status = 'accepted' and new.status = 'cancelled')
      ) then
        raise exception 'INVALID_TRANSITION: % -> %', old.status, new.status;
      end if;
      if new.status = 'cancelled' and exists (
        select 1 from public.rentals where quote_id = new.id and status <> 'cancelled'
      ) then
        raise exception 'QUOTE_HAS_RENTAL: annulez d''abord la location';
      end if;
      if new.status = 'sent' then
        new.sent_at := now();
        new.issue_date := current_date;
      elsif new.status in ('accepted', 'refused') then
        new.responded_at := now();
      elsif new.status = 'draft' then
        new.responded_at := null;
      end if;
    end if;

    if old.status <> 'draft' and (
      new.valid_until, new.start_date, new.end_date, new.delivery_fee_cents, new.discount_cents,
      new.extra_fees_cents, new.extra_fees_label, new.conditions, new.notes, new.subtotal_cents
    ) is distinct from (
      old.valid_until, old.start_date, old.end_date, old.delivery_fee_cents, old.discount_cents,
      old.extra_fees_cents, old.extra_fees_label, old.conditions, old.notes, old.subtotal_cents
    ) then
      raise exception 'QUOTE_LOCKED: repassez le devis en brouillon pour le modifier';
    end if;
  end if;

  new.total_cents := new.subtotal_cents + new.delivery_fee_cents + new.extra_fees_cents - new.discount_cents;
  return new;
end;
$$;

create trigger quote_before_write
  before insert or update on public.quotes
  for each row execute function private.quote_before_write();

create or replace function private.quote_before_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' then
    raise exception 'QUOTE_LOCKED: seul un brouillon peut être supprimé';
  end if;
  return old;
end;
$$;

create trigger quote_before_delete
  before delete on public.quotes
  for each row execute function private.quote_before_delete();

create or replace function private.quote_sync_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.quote_requests set status = 'in_review'
     where id = new.quote_request_id and status = 'pending';
  elsif new.status is distinct from old.status then
    update public.quote_requests
       set status = case new.status
         when 'sent' then 'quoted'
         when 'accepted' then 'accepted'
         when 'refused' then 'declined'
         when 'draft' then 'in_review'
         else status
       end::public.quote_request_status
     where id = new.quote_request_id
       and status not in ('confirmed', 'cancelled', 'rejected');
  end if;
  return null;
end;
$$;

create trigger quote_sync_request
  after insert or update of status on public.quotes
  for each row execute function private.quote_sync_request();

create or replace function private.quote_lines_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status public.quote_status;
begin
  select status into v_status from public.quotes where id = coalesce(new.quote_id, old.quote_id);
  if v_status is not null and v_status <> 'draft' then
    raise exception 'QUOTE_LOCKED: repassez le devis en brouillon pour le modifier';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger quote_lines_guard
  before insert or update or delete on public.quote_items_pricing
  for each row execute function private.quote_lines_guard();

create or replace function private.quote_recalc_subtotal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quotes q
     set subtotal_cents = coalesce(
       (select sum(l.line_total_cents) from public.quote_items_pricing l where l.quote_id = q.id), 0)
   where q.id = coalesce(new.quote_id, old.quote_id);
  return null;
end;
$$;

create trigger quote_recalc_subtotal
  after insert or update or delete on public.quote_items_pricing
  for each row execute function private.quote_recalc_subtotal();

-- ---------------------------------------------------------------- privileges on private helpers
revoke all on all functions in schema private from public;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.is_admin() to anon, authenticated, service_role;
grant execute on function private.is_privileged() to anon, authenticated, service_role;
