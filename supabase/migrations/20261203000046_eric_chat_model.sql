-- Gemini model used by Eric's written chat (generateContent + function calling), chosen in Admin › IA › Assistant.
alter table public.eric_settings
  add column chat_model text not null default 'gemini-flash-latest' check (chat_model ~ '^[a-zA-Z0-9.\-/]{3,100}$');
