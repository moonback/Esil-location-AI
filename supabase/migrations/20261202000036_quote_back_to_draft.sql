-- ESIL-LOCATION — an accepted or cancelled quote can go back to draft to be edited and sent again,
-- as long as no rental was created from it (rentals.quote_id is unique: one rental per quote, ever).
-- A cancelled rental is deleted when its quote goes back to draft, so confirming the new version creates a fresh one.
-- Same function as 20261130000002_functions.sql, only the transition rules change.

-- Security definer: admins have no DELETE policy on rentals; this is the only path that deletes one.
create or replace function private.drop_cancelled_rental(p_quote_id uuid, p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (private.is_admin() or (select auth.role()) = 'service_role') then
    raise exception 'FORBIDDEN';
  end if;
  delete from public.rentals where quote_id = p_quote_id and status = 'cancelled';
  if found then
    update public.quote_requests set status = 'in_review' where id = p_request_id and status = 'confirmed';
  end if;
end;
$$;
-- Called from the quote trigger, which runs as the admin: execute is granted, the admin check is inside.
revoke all on function private.drop_cancelled_rental(uuid, uuid) from public;
grant execute on function private.drop_cancelled_rental(uuid, uuid) to authenticated, service_role;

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
        (old.status = 'accepted' and new.status in ('draft', 'cancelled')) or
        (old.status = 'cancelled' and new.status = 'draft')
      ) then
        raise exception 'INVALID_TRANSITION: % -> %', old.status, new.status;
      end if;
      if new.status = 'cancelled' and exists (
        select 1 from public.rentals where quote_id = new.id and status <> 'cancelled'
      ) then
        raise exception 'QUOTE_HAS_RENTAL: annulez d''abord la location';
      end if;
      if new.status = 'draft' then
        if exists (select 1 from public.rentals where quote_id = new.id and status <> 'cancelled') then
          raise exception 'QUOTE_HAS_RENTAL: annulez d''abord la location';
        end if;
        perform private.drop_cancelled_rental(new.id, new.quote_request_id);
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
