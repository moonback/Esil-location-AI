-- The written chat model may also be an OpenRouter id ("vendor/model", possibly with ":free" or "_"): same rule as search_model.
alter table public.eric_settings drop constraint if exists eric_settings_chat_model_check;
alter table public.eric_settings
  add constraint eric_settings_chat_model_check check (chat_model ~ '^[a-zA-Z0-9._:/-]{3,160}$');
