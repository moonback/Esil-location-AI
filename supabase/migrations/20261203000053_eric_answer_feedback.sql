-- Visitors' 👍/👎 on the public assistant's answers (page /assistant).
-- Only the assistant's own answer is kept, never what the visitor wrote: the public chat stores no visitor text.
create table public.eric_answer_feedback (
  id bigint generated always as identity primary key,
  -- Random id the server gave the answer (crypto.randomUUID in /api/eric/public): one vote per answer, changeable.
  message_id uuid not null unique,
  vote text not null check (vote in ('up', 'down')),
  answer text not null check (char_length(answer) between 1 and 8000),
  pathname text not null default '/assistant' check (char_length(pathname) between 1 and 300 and left(pathname, 1) = '/' and position('?' in pathname) = 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index eric_answer_feedback_created_at_idx on public.eric_answer_feedback (created_at desc);
create index eric_answer_feedback_vote_idx on public.eric_answer_feedback (vote, created_at desc);

-- Written only by the server route (service role); administrators can read.
alter table public.eric_answer_feedback enable row level security;
revoke all on public.eric_answer_feedback from anon, authenticated;
grant select on public.eric_answer_feedback to authenticated;
grant all on public.eric_answer_feedback to service_role;
grant usage, select on sequence public.eric_answer_feedback_id_seq to service_role;

create policy eric_answer_feedback_admin_read on public.eric_answer_feedback
  for select to authenticated using ((select private.is_admin()));
