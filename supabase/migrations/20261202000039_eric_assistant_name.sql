-- Prénom de l'assistant vocal, modifiable depuis Administration > Eric > Réglages.
alter table public.eric_settings
  add column assistant_name text not null default 'Eric' check (char_length(assistant_name) between 1 and 40);
