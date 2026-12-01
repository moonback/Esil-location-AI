-- Background audits are created with status 'queued' before the worker picks them up.
alter table public.seo_runs drop constraint if exists seo_runs_status_check;
alter table public.seo_runs
  add constraint seo_runs_status_check check (status in ('pending', 'queued', 'running', 'completed', 'failed'));
alter table public.seo_runs alter column status set default 'queued';
