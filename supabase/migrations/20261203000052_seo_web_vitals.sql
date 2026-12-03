-- Privacy-conscious field measurements for public pages only.
create table public.seo_web_vitals (
  id bigint generated always as identity primary key,
  metric_id text not null unique check (char_length(metric_id) between 1 and 120),
  metric_name text not null check (metric_name in ('LCP', 'INP', 'CLS', 'FCP', 'TTFB')),
  metric_value numeric(12, 3) not null check (metric_value >= 0),
  metric_delta numeric(12, 3) not null check (metric_delta >= 0),
  rating text not null check (rating in ('good', 'needs-improvement', 'poor')),
  pathname text not null check (char_length(pathname) between 1 and 300 and left(pathname, 1) = '/' and position('?' in pathname) = 0),
  device text not null check (device in ('mobile', 'tablet', 'desktop')),
  navigation_type text not null default 'unknown' check (char_length(navigation_type) <= 30),
  created_at timestamptz not null default now()
);

create index seo_web_vitals_created_at_idx on public.seo_web_vitals (created_at desc);
create index seo_web_vitals_path_metric_idx on public.seo_web_vitals (pathname, metric_name, created_at desc);

alter table public.seo_web_vitals enable row level security;
revoke all on public.seo_web_vitals from anon, authenticated;
grant select on public.seo_web_vitals to authenticated;
grant all on public.seo_web_vitals to service_role;
grant usage, select on sequence public.seo_web_vitals_id_seq to service_role;

create policy seo_web_vitals_admin_read on public.seo_web_vitals
  for select to authenticated using ((select private.is_admin()));

-- Opportunistic 90-day retention cleanup, once per 100 accepted measurements.
create function private.prune_seo_web_vitals()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.id % 100) = 0 then
    delete from public.seo_web_vitals where created_at < now() - interval '90 days';
  end if;
  return new;
end;
$$;

create trigger seo_web_vitals_retention
  after insert on public.seo_web_vitals
  for each row execute function private.prune_seo_web_vitals();

revoke all on function private.prune_seo_web_vitals() from public, anon, authenticated;
