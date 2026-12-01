-- Human approval queue for Eric. Proposals are inert until an authenticated admin approves them.
create table public.eric_action_requests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.eric_sessions(id) on delete set null,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  approved_by uuid references public.profiles(id) on delete set null,
  action_type text not null check (action_type in ('create_quote_draft','confirm_rental')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  summary jsonb not null check (jsonb_typeof(summary) = 'object'),
  status text not null default 'pending' check (status in ('pending','executing','completed','rejected','failed','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  executed_at timestamptz,
  result jsonb,
  error text,
  check (expires_at > created_at)
);
create index eric_action_requests_pending_idx
  on public.eric_action_requests (status, expires_at, created_at desc);
create index eric_action_requests_admin_idx
  on public.eric_action_requests (requested_by, created_at desc);

alter table public.eric_action_requests enable row level security;
revoke all on public.eric_action_requests from anon, authenticated;
grant select, insert, update on public.eric_action_requests to authenticated;
grant all on public.eric_action_requests to service_role;

create policy eric_action_requests_admin_read on public.eric_action_requests
  for select to authenticated using ((select private.is_admin()));
create policy eric_action_requests_admin_insert on public.eric_action_requests
  for insert to authenticated with check (
    (select private.is_admin()) and requested_by = (select auth.uid())
  );
create policy eric_action_requests_admin_update on public.eric_action_requests
  for update to authenticated using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Expire stale requests when the admin queue is read; no background worker is required.
create or replace function public.expire_eric_action_requests()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare affected integer;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.eric_action_requests
     set status = 'expired'
   where status = 'pending' and expires_at <= now();
  get diagnostics affected = row_count;
  return affected;
end;
$$;
revoke execute on function public.expire_eric_action_requests() from public, anon;
grant execute on function public.expire_eric_action_requests() to authenticated;
