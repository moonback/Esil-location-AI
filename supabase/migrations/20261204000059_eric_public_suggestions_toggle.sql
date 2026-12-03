-- Admin › IA › Assistant: lets the admin hide the welcome suggestions of /assistant (custom or default ones).
-- true keeps today's behaviour. RLS is unchanged (admin-only table). Idempotent.
alter table public.eric_settings
  add column if not exists public_suggestions_enabled boolean not null default true;
