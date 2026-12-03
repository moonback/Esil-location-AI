-- Public written chat (/assistant, site visitors): its own model, prompt, greeting, suggestions, tools and rate limit,
-- set in Admin › IA › Assistant. show_on_site remains the on/off switch. RLS is unchanged (admin-only table).
-- Idempotent: safe to re-run after a partial application.
alter table public.eric_settings
  add column if not exists public_chat_model text check (public_chat_model is null or public_chat_model ~ '^[a-zA-Z0-9._:/-]{3,160}$'),
  add column if not exists public_instructions text not null default '' check (char_length(public_instructions) <= 2000),
  add column if not exists public_greeting text not null default '' check (char_length(public_greeting) <= 120),
  add column if not exists public_suggestions text[] not null default '{}' check (cardinality(public_suggestions) <= 6),
  -- The server also intersects this list with its hard-coded read-only allowlist.
  add column if not exists public_allowed_tools text[] not null default '{chercher_produit,lister_produits,fiche_produit,lister_categories,disponibilite}',
  add column if not exists public_messages_per_10min integer not null default 20 check (public_messages_per_10min between 1 and 200);

-- naviguer_site is no longer offered to visitors (it left the chat page).
alter table public.eric_settings alter column public_allowed_tools set default '{chercher_produit,lister_produits,fiche_produit,lister_categories,disponibilite}';
update public.eric_settings set public_allowed_tools = array_remove(public_allowed_tools, 'naviguer_site');
