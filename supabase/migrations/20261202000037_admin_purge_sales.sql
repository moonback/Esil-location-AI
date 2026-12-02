-- ESIL-LOCATION — admin "empty everything": deletes every quote request, quote and rental in one transaction.
-- Rentals have no DELETE policy and sent quotes are protected by quote_before_delete, so this goes through a
-- SECURITY DEFINER function that checks the caller is an admin and re-checks the typed confirmation word.

-- Sent / accepted quotes may be deleted only while the purge below runs (transaction-local setting).
create or replace function private.quote_before_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and coalesce(current_setting('esil.purge_sales', true), '') <> 'on' then
    raise exception 'QUOTE_LOCKED: seul un brouillon peut être supprimé';
  end if;
  return old;
end;
$$;

create or replace function public.admin_purge_sales(p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rentals integer;
  v_quotes integer;
  v_requests integer;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_confirmation is distinct from 'SUPPRIMER' then
    raise exception 'FORBIDDEN';
  end if;
  perform set_config('esil.purge_sales', 'on', true);
  -- rental_items cascade; stock_movements keep their history with rental_id set to null.
  delete from public.rentals where true;
  get diagnostics v_rentals = row_count;
  delete from public.quotes where true;
  get diagnostics v_quotes = row_count;
  -- quote_items and quote_request_notes cascade.
  delete from public.quote_requests where true;
  get diagnostics v_requests = row_count;
  perform set_config('esil.purge_sales', '', true);
  return jsonb_build_object('rentals', v_rentals, 'quotes', v_quotes, 'requests', v_requests);
end;
$$;

revoke all on function public.admin_purge_sales(text) from public, anon;
grant execute on function public.admin_purge_sales(text) to authenticated;
