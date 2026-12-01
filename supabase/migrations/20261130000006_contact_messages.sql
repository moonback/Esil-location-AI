-- ESIL-LOCATION — contact form messages. Visitors write only through the RPC; admins read them.

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  message text not null check (char_length(message) between 10 and 4000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;
grant all on public.contact_messages to service_role;

create policy contact_messages_admin_select on public.contact_messages for select to authenticated
  using ((select private.is_admin()));
create policy contact_messages_admin_update on public.contact_messages for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy contact_messages_admin_delete on public.contact_messages for delete to authenticated
  using ((select private.is_admin()));

create or replace function public.submit_contact_message(p_name text, p_email text, p_phone text, p_message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- Basic flood guard: at most 3 messages per address per hour.
  if (select count(*) from public.contact_messages
       where lower(email) = lower(trim(p_email)) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'TOO_MANY_MESSAGES';
  end if;
  insert into public.contact_messages (name, email, phone, message)
  values (trim(p_name), lower(trim(p_email)), nullif(trim(p_phone), ''), trim(p_message))
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.submit_contact_message(text, text, text, text) from public;
grant execute on function public.submit_contact_message(text, text, text, text) to anon, authenticated, service_role;
