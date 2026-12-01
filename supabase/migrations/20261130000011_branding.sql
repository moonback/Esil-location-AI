-- ESIL-LOCATION — brand settings (roadmap lot 3): site theme, favicon, quote PDF template, editable email texts.
-- JSON settings are validated by the app (src/lib/theme.ts, src/lib/email/customizable.ts); an unreadable value
-- falls back to the built-in defaults, so the site and the emails never break.

alter table public.company_settings
  -- { ink, brass, brass_deep, background, radius, fonts }
  add column theme jsonb not null default '{}'::jsonb check (jsonb_typeof(theme) = 'object'),
  add column favicon_url text,
  -- { accent, show_logo, legal_mentions, annex_terms }
  add column quote_pdf jsonb not null default '{}'::jsonb check (jsonb_typeof(quote_pdf) = 'object');

-- Only the texts the team edits are stored; tables of items and buttons stay in code.
create table public.email_templates (
  key text primary key check (key in ('request_confirmation', 'quote_sent', 'quote_accepted', 'quote_refused', 'rental_confirmed')),
  subject text not null check (char_length(subject) between 1 and 150),
  intro text not null default '' check (char_length(intro) <= 3000),
  outro text not null default '' check (char_length(outro) <= 3000),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.email_templates for each row execute function private.set_updated_at();

alter table public.email_templates enable row level security;
revoke all on public.email_templates from anon, authenticated;
grant select, insert, update, delete on public.email_templates to authenticated;
grant all on public.email_templates to service_role;
create policy email_templates_admin on public.email_templates for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
