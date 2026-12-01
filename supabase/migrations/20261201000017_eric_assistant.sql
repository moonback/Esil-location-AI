-- Eric: admin-only voice technician (Gemini Live). No audio or transcript is stored.

create table public.eric_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  show_on_site boolean not null default true,
  model text not null default 'gemini-3.8-live' check (char_length(model) between 3 and 100),
  voice text not null default 'Charon' check (char_length(voice) between 1 and 50),
  language_code text not null default 'fr-FR' check (char_length(language_code) between 2 and 10),
  instructions text not null default '' check (char_length(instructions) <= 4000),
  max_session_minutes integer not null default 10 check (max_session_minutes between 1 and 15),
  max_sessions_per_day integer not null default 20 check (max_sessions_per_day between 1 and 200),
  monthly_budget_eur numeric(8,2) not null default 10 check (monthly_budget_eur >= 0),
  cost_per_minute_eur numeric(8,4) not null default 0.10 check (cost_per_minute_eur >= 0),
  allowed_tools text[] not null default '{chercher_produit,fiche_produit,disponibilite,resume_tableau_de_bord,guide_admin,etat_seo}',
  show_transcript boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
insert into public.eric_settings (id) values (1);
create trigger set_updated_at before update on public.eric_settings for each row execute function private.set_updated_at();

create table public.eric_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete cascade,
  model text not null,
  page_path text not null default '/' check (char_length(page_path) <= 300),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  max_minutes integer not null,
  duration_seconds integer check (duration_seconds >= 0),
  tools_used text[] not null default '{}',
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  estimated_cost_eur numeric(10,4) check (estimated_cost_eur >= 0),
  end_reason text check (end_reason in ('user', 'timeout', 'error', 'disconnected'))
);
create index eric_sessions_started_idx on public.eric_sessions (started_at desc);
create index eric_sessions_admin_idx on public.eric_sessions (admin_id, started_at desc);

alter table public.eric_settings enable row level security;
alter table public.eric_sessions enable row level security;
revoke all on public.eric_settings, public.eric_sessions from anon, authenticated;
grant select, update on public.eric_settings to authenticated;
grant select, insert, update on public.eric_sessions to authenticated;
grant all on public.eric_settings, public.eric_sessions to service_role;

create policy eric_settings_admin on public.eric_settings for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
-- Admins see every session (history page) but only open and close their own.
create policy eric_sessions_admin_read on public.eric_sessions for select to authenticated
  using ((select private.is_admin()));
create policy eric_sessions_admin_insert on public.eric_sessions for insert to authenticated
  with check ((select private.is_admin()) and admin_id = (select auth.uid()));
create policy eric_sessions_admin_update on public.eric_sessions for update to authenticated
  using ((select private.is_admin()) and admin_id = (select auth.uid()))
  with check ((select private.is_admin()) and admin_id = (select auth.uid()));
