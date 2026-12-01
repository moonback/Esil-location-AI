-- ESIL-LOCATION — Motion Studio projects, immutable versions and asynchronous render jobs.

create table public.motion_projects (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  aspect_ratio text not null default '16:9' check (aspect_ratio in ('16:9', '9:16', '1:1')),
  duration_seconds integer not null default 15 check (duration_seconds between 3 and 90),
  status text not null default 'draft' check (status in ('draft', 'ready', 'rendering', 'rendered', 'failed')),
  prompt text not null default '' check (char_length(prompt) <= 10000),
  composition jsonb not null default '{}'::jsonb check (jsonb_typeof(composition) = 'object'),
  selected_product_ids uuid[] not null default '{}',
  thumbnail_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index motion_projects_created_by_idx on public.motion_projects (created_by, updated_at desc);
create trigger set_updated_at before update on public.motion_projects
  for each row execute function private.set_updated_at();

create table public.motion_project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.motion_projects (id) on delete cascade,
  version_number integer not null check (version_number > 0),
  prompt text not null default '' check (char_length(prompt) <= 10000),
  composition jsonb not null check (jsonb_typeof(composition) = 'object'),
  model text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (project_id, version_number)
);
create index motion_project_versions_history_idx on public.motion_project_versions (project_id, version_number desc);

create table public.motion_render_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.motion_projects (id) on delete cascade,
  version_id uuid references public.motion_project_versions (id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  progress integer not null default 0 check (progress between 0 and 100),
  output_path text,
  error_message text check (error_message is null or char_length(error_message) <= 1000),
  attempts integer not null default 0 check (attempts between 0 and 10),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index motion_render_jobs_queue_idx on public.motion_render_jobs (status, created_at) where status in ('queued', 'processing');
create index motion_render_jobs_project_idx on public.motion_render_jobs (project_id, created_at desc);
create trigger set_updated_at before update on public.motion_render_jobs
  for each row execute function private.set_updated_at();

alter table public.motion_projects enable row level security;
alter table public.motion_project_versions enable row level security;
alter table public.motion_render_jobs enable row level security;

revoke all on public.motion_projects, public.motion_project_versions, public.motion_render_jobs from anon, authenticated;
grant select, insert, update, delete on public.motion_projects, public.motion_project_versions, public.motion_render_jobs to authenticated;
grant all on public.motion_projects, public.motion_project_versions, public.motion_render_jobs to service_role;

create policy motion_projects_admin_all on public.motion_projects for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy motion_versions_admin_all on public.motion_project_versions for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy motion_jobs_admin_all on public.motion_render_jobs for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('motion-exports', 'motion-exports', false, 524288000, array['video/mp4', 'image/png', 'image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy motion_storage_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'motion-exports' and (select private.is_admin()));
create policy motion_storage_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'motion-exports' and (select private.is_admin()));
create policy motion_storage_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'motion-exports' and (select private.is_admin()))
  with check (bucket_id = 'motion-exports' and (select private.is_admin()));
create policy motion_storage_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'motion-exports' and (select private.is_admin()));
