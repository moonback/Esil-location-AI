-- Fix the model-switch RPC: Supabase rejects DELETE statements without a WHERE clause.
-- product_id is a primary key and therefore non-null for every stored embedding.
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

    delete from public.product_embeddings
    where product_id is not null;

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
