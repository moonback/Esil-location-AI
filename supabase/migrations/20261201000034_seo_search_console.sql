-- ESIL-LOCATION — Google Search Console performance, as returned by the API (never estimated).
-- Filled by the server-only sync (service account, read-only scope). Admin read only.

create table public.seo_search_console_daily (
  id bigint generated always as identity primary key,
  date date not null,
  page text not null check (char_length(page) between 1 and 2048),
  query text not null check (char_length(query) <= 1000),
  device text not null check (device in ('DESKTOP', 'MOBILE', 'TABLET')),
  clicks integer not null check (clicks >= 0),
  impressions integer not null check (impressions >= 0),
  ctr numeric(7,6) not null check (ctr between 0 and 1),
  position numeric(8,2) not null check (position >= 0),
  collected_at timestamptz not null default now(),
  unique (date, page, query, device)
);
create index seo_search_console_daily_date_idx on public.seo_search_console_daily (date desc);
create index seo_search_console_daily_page_idx on public.seo_search_console_daily (page, date desc);

alter table public.seo_search_console_daily enable row level security;
revoke all on public.seo_search_console_daily from anon, authenticated;
grant select on public.seo_search_console_daily to authenticated;
grant all on public.seo_search_console_daily to service_role;
grant usage, select on sequence public.seo_search_console_daily_id_seq to service_role;

create policy seo_search_console_daily_admin_read on public.seo_search_console_daily for select to authenticated
  using ((select private.is_admin()));

-- Aggregates over a date range. security invoker: RLS above applies, so only admins get rows.
-- Position is impression-weighted, like the Search Console interface.
create function public.seo_search_console_pages(p_start date, p_end date)
returns table (page text, clicks bigint, impressions bigint, ctr numeric, "position" numeric)
language sql stable security invoker set search_path = '' as $$
  select d.page, sum(d.clicks), sum(d.impressions),
    case when sum(d.impressions) > 0 then sum(d.clicks)::numeric / sum(d.impressions) else 0 end,
    sum(d.position * d.impressions) / nullif(sum(d.impressions), 0)
  from public.seo_search_console_daily d
  where d.date between p_start and p_end
  group by d.page
$$;

create function public.seo_search_console_queries(p_start date, p_end date)
returns table (query text, page text, clicks bigint, impressions bigint, ctr numeric, "position" numeric)
language sql stable security invoker set search_path = '' as $$
  select d.query, d.page, sum(d.clicks), sum(d.impressions),
    case when sum(d.impressions) > 0 then sum(d.clicks)::numeric / sum(d.impressions) else 0 end,
    sum(d.position * d.impressions) / nullif(sum(d.impressions), 0)
  from public.seo_search_console_daily d
  where d.date between p_start and p_end
  group by d.query, d.page
$$;

revoke all on function public.seo_search_console_pages(date, date), public.seo_search_console_queries(date, date) from public, anon;
grant execute on function public.seo_search_console_pages(date, date), public.seo_search_console_queries(date, date) to authenticated, service_role;
