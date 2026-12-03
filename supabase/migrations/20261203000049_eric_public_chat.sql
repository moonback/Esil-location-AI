-- Public written chat (/assistant, site visitors): its own model, prompt, greeting, suggestions, tools and rate limit,
-- set in Admin › IA › Assistant. show_on_site remains the on/off switch. RLS is unchanged (admin-only table).
alter table public.eric_settings
  add column public_chat_model text check (public_chat_model is null or public_chat_model ~ '^[a-zA-Z0-9._:/-]{3,160}$'),
  add column public_instructions text not null default '' check (char_length(public_instructions) <= 2000),
  add column public_greeting text not null default '' check (char_length(public_greeting) <= 120),
  add column public_suggestions text[] not null default '{}' check (cardinality(public_suggestions) <= 6),
  -- The server also intersects this list with its hard-coded read-only allowlist.
  add column public_allowed_tools text[] not null default '{chercher_produit,lister_produits,fiche_produit,lister_categories,naviguer_site,disponibilite}',
  add column public_messages_per_10min integer not null default 20 check (public_messages_per_10min between 1 and 200);
