-- Restrict state transitions to audited, admin-only RPCs; authenticated clients cannot edit queue rows directly.
revoke update on public.eric_action_requests from authenticated;
drop policy if exists eric_action_requests_admin_update on public.eric_action_requests;

create or replace function public.claim_eric_action_request(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare item public.eric_action_requests;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.eric_action_requests
     set status = 'executing', approved_by = (select auth.uid())
   where id = p_id and status = 'pending' and expires_at > now()
  returning * into item;
  if not found then return null; end if;
  return to_jsonb(item);
end;
$$;

create or replace function public.complete_eric_action_request(p_id uuid, p_result jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.eric_action_requests
     set status = 'completed', executed_at = now(), result = p_result, error = null
   where id = p_id and status = 'executing' and approved_by = (select auth.uid());
  return found;
end;
$$;

create or replace function public.fail_eric_action_request(p_id uuid, p_error text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.eric_action_requests
     set status = 'failed', executed_at = now(), error = left(p_error, 500)
   where id = p_id and status = 'executing' and approved_by = (select auth.uid());
  return found;
end;
$$;

create or replace function public.reject_eric_action_request(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.eric_action_requests
     set status = 'rejected', approved_by = (select auth.uid())
   where id = p_id and status = 'pending';
  return found;
end;
$$;

create or replace function public.expire_eric_action_requests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare affected integer;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.eric_action_requests set status = 'expired'
   where status = 'pending' and expires_at <= now();
  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke execute on function public.claim_eric_action_request(uuid) from public, anon;
revoke execute on function public.complete_eric_action_request(uuid, jsonb) from public, anon;
revoke execute on function public.fail_eric_action_request(uuid, text) from public, anon;
revoke execute on function public.reject_eric_action_request(uuid) from public, anon;
revoke execute on function public.expire_eric_action_requests() from public, anon;
grant execute on function public.claim_eric_action_request(uuid) to authenticated;
grant execute on function public.complete_eric_action_request(uuid, jsonb) to authenticated;
grant execute on function public.fail_eric_action_request(uuid, text) to authenticated;
grant execute on function public.reject_eric_action_request(uuid) to authenticated;
grant execute on function public.expire_eric_action_requests() to authenticated;
