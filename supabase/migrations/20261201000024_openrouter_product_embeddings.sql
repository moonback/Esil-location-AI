-- Move product embeddings to OpenRouter and persist the selected model.
create table public.product_embedding_settings (
  id integer primary key check (id = 1),
  model_id text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.product_embedding_settings enable row level security;
revoke all on public.product_embedding_settings from anon, authenticated;
grant select on public.product_embedding_settings to authenticated;
grant all on public.product_embedding_settings to service_role;

create policy product_embedding_settings_admin_select on public.product_embedding_settings
  for select to authenticated using ((select private.is_admin()));

insert into public.product_embedding_settings (id, model_id)
values (1, 'openai/text-embedding-3-small')
on conflict (id) do update
  set model_id = excluded.model_id, updated_at = now();

-- Existing Gemini vectors cannot be mixed with OpenRouter vectors, even when
-- both happen to use 768 dimensions. Rebuild the index using one model space.
delete from public.product_embeddings;

insert into public.product_embedding_jobs (product_id, queued_at, attempts, last_error)
select id, now(), 0, null from public.products
on conflict (product_id) do update
  set queued_at = excluded.queued_at, attempts = 0, last_error = null;

create or replace function public.set_product_embedding_model(p_model_id text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
  v_pending integer;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_model_id is null or length(btrim(p_model_id)) < 3 or length(p_model_id) > 200 then
    raise exception 'INVALID_MODEL_ID';
  end if;

  select model_id into v_current
  from public.product_embedding_settings
  where id = 1
  for update;

  if v_current is distinct from p_model_id then
    insert into public.product_embedding_settings (id, model_id, updated_at, updated_by)
    values (1, p_model_id, now(), auth.uid())
    on conflict (id) do update
      set model_id = excluded.model_id,
          updated_at = excluded.updated_at,
          updated_by = excluded.updated_by;

    delete from public.product_embeddings;

    insert into public.product_embedding_jobs (product_id, queued_at, attempts, last_error)
    select id, now(), 0, null from public.products
    on conflict (product_id) do update
      set queued_at = excluded.queued_at, attempts = 0, last_error = null;
  end if;

  select count(*)::integer into v_pending from public.product_embedding_jobs;
  return coalesce(v_pending, 0);
end;
$$;

revoke execute on function public.set_product_embedding_model(text) from public, anon;
grant execute on function public.set_product_embedding_model(text) to authenticated;
