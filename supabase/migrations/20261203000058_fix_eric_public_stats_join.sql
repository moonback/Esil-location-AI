-- Fix Admin › IA › Performance: "FULL JOIN is only supported with merge-joinable or hash-joinable join conditions"
-- (a full join on "is not distinct from", needed for the null prompt version). Same function as migration 057,
-- counting events and votes from one union instead of joining them. Same signature: grants are kept.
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
declare
  since_at timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  with r as (
    select e.prompt_version, e.kind
    from public.eric_public_events e
    where e.created_at >= since_at
    union all
    select f.prompt_version, 'vote_' || f.vote::text
    from public.eric_answer_feedback f
    where f.updated_at >= since_at
  )
  select r.prompt_version,
    (select min(e.created_at) from public.eric_public_events e where e.prompt_version is not distinct from r.prompt_version),
    count(*) filter (where r.kind = 'turn'),
    count(*) filter (where r.kind = 'vote_up'),
    count(*) filter (where r.kind = 'vote_down'),
    count(*) filter (where r.kind = 'cart_add'),
    count(*) filter (where r.kind = 'quote_click')
  from r
  group by r.prompt_version
  order by 2 desc nulls last;
end;
$$;
