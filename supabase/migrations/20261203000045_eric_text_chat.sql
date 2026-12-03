-- Eric written chat: text sessions and their message history (voice transcripts are still not stored).
-- Every tool call (voice or text) is logged as a 'tool' message so admins can see each action.

alter table public.eric_sessions
  add column mode text not null default 'voice' check (mode in ('voice', 'text'));
create index eric_sessions_admin_mode_idx on public.eric_sessions (admin_id, mode, started_at desc);

create table public.eric_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.eric_sessions(id) on delete cascade,
  kind text not null check (kind in ('admin', 'eric', 'tool')),
  content text not null default '' check (char_length(content) <= 8000),
  tool_name text check (tool_name is null or char_length(tool_name) <= 60),
  tool_args jsonb,
  tool_result jsonb,
  created_at timestamptz not null default now()
);
create index eric_messages_session_idx on public.eric_messages (session_id, created_at);

alter table public.eric_messages enable row level security;
revoke all on public.eric_messages from anon, authenticated;
grant select, insert on public.eric_messages to authenticated;
grant all on public.eric_messages to service_role;

-- Admins read every conversation (history page) but only write into their own sessions.
create policy eric_messages_admin_read on public.eric_messages for select to authenticated
  using ((select private.is_admin()));
create policy eric_messages_admin_insert on public.eric_messages for insert to authenticated
  with check (
    (select private.is_admin())
    and exists (select 1 from public.eric_sessions s where s.id = session_id and s.admin_id = (select auth.uid()))
  );
