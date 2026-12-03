-- Allow administrators to clear the complete assistant session history.
-- eric_messages are removed by their ON DELETE CASCADE foreign key.
-- eric_action_requests are preserved; their session_id is set to NULL.
grant delete on public.eric_sessions to authenticated;
create policy eric_sessions_admin_delete on public.eric_sessions
  for delete to authenticated
  using ((select private.is_admin()));
