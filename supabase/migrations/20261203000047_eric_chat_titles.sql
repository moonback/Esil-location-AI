-- Written conversations can be renamed and deleted by the admin who owns them.
alter table public.eric_sessions
  add column title text check (title is null or char_length(title) between 1 and 120);

-- Only written conversations: voice sessions stay as the billing record. Messages go with the session (on delete cascade);
-- approval requests keep their history (session_id set null).
grant delete on public.eric_sessions to authenticated;
create policy eric_sessions_admin_delete on public.eric_sessions for delete to authenticated
  using ((select private.is_admin()) and admin_id = (select auth.uid()) and mode = 'text');
