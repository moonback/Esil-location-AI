-- Public assistant analytics (Admin › IA › Performance): which prompt version answers better and sells more.
-- No visitor message is stored. Searches keep the assistant's own short catalogue query (≤ 80 characters)
-- so the team can see what the catalogue lacks.

-- Prompt version (short hash of the public prompt, its admin preferences and the model) the vote was cast under.
alter table public.eric_answer_feedback
  add column if not exists prompt_version text check (prompt_version is null or char_length(prompt_version) <= 40);

create table public.eric_public_events (
  id bigint generated always as identity primary key,
  -- turn: one answered visitor message; search: one catalogue search; cart_add / quote_click: from the assistant's pages.
  kind text not null check (kind in ('turn', 'search', 'cart_add', 'quote_click')),
  prompt_version text check (prompt_version is null or char_length(prompt_version) <= 40),
  -- search only: the assistant's query and the relevance (0-100) of its best result; null relevance = keyword fallback with results.
  query text check (query is null or char_length(query) <= 80),
  relevance smallint check (relevance is null or relevance between 0 and 100),
  created_at timestamptz not null default now()
);

create index eric_public_events_kind_created_at_idx on public.eric_public_events (kind, created_at desc);
create index eric_public_events_version_idx on public.eric_public_events (prompt_version, created_at);

-- Written only by the server routes (service role); administrators can read.
alter table public.eric_public_events enable row level security;
revoke all on public.eric_public_events from anon, authenticated;
grant select on public.eric_public_events to authenticated;
grant all on public.eric_public_events to service_role;
grant usage, select on sequence public.eric_public_events_id_seq to service_role;

create policy eric_public_events_admin_read on public.eric_public_events
  for select to authenticated using ((select private.is_admin()));

-- Totals per prompt version over the last p_days, aggregated in SQL (no row cap). first_seen is all-time, to match a deploy.
create or replace function public.eric_public_stats(p_days integer default 30)
returns table (
  prompt_version text,
  first_seen timestamptz,
  turns bigint,
  votes_up bigint,
  votes_down bigint,
  cart_adds bigint,
  quote_clicks bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  with since as (
    select now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365))) as since_at
  ), ev as (
    select e.prompt_version,
      count(*) filter (where e.kind = 'turn') as turns,
      count(*) filter (where e.kind = 'cart_add') as cart_adds,
      count(*) filter (where e.kind = 'quote_click') as quote_clicks
    from public.eric_public_events e, since
    where e.created_at >= since.since_at
    group by e.prompt_version
  ), fb as (
    select f.prompt_version,
      count(*) filter (where f.vote = 'up') as votes_up,
      count(*) filter (where f.vote = 'down') as votes_down
    from public.eric_answer_feedback f, since
    where f.updated_at >= since.since_at
    group by f.prompt_version
  ), versions as (
    select coalesce(ev.prompt_version, fb.prompt_version) as prompt_version,
      coalesce(ev.turns, 0) as turns, coalesce(fb.votes_up, 0) as votes_up, coalesce(fb.votes_down, 0) as votes_down,
      coalesce(ev.cart_adds, 0) as cart_adds, coalesce(ev.quote_clicks, 0) as quote_clicks
    from ev full join fb on ev.prompt_version is not distinct from fb.prompt_version
  )
  select v.prompt_version,
    (select min(e.created_at) from public.eric_public_events e where e.prompt_version is not distinct from v.prompt_version),
    v.turns, v.votes_up, v.votes_down, v.cart_adds, v.quote_clicks
  from versions v
  order by 2 desc nulls last;
end;
$$;

-- The searches whose best result matched least: what visitors look for that the catalogue (or its descriptions) lacks.
create or replace function public.eric_public_weak_searches(p_days integer default 30, p_limit integer default 15)
returns table (query text, searches bigint, best_relevance smallint, last_at timestamptz)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select lower(e.query), count(*), max(e.relevance)::smallint, max(e.created_at)
  from public.eric_public_events e
  where e.kind = 'search' and e.query is not null and e.relevance is not null
    and e.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
  group by lower(e.query)
  order by max(e.relevance) asc, count(*) desc
  limit greatest(1, least(coalesce(p_limit, 15), 50));
end;
$$;

revoke execute on function public.eric_public_stats(integer) from public, anon;
grant execute on function public.eric_public_stats(integer) to authenticated;
revoke execute on function public.eric_public_weak_searches(integer, integer) from public, anon;
grant execute on function public.eric_public_weak_searches(integer, integer) to authenticated;
