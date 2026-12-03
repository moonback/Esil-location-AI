-- Open the semantic product search to site visitors (public assistant on /assistant).
-- Visitors only ever get published products, the same rule as the products_read policy;
-- admins keep seeing hidden products. Embeddings and their settings stay admin-only tables:
-- visitors reach them only through these two functions.

-- The query must be embedded with the model the catalogue was indexed with; only its id is exposed.
create or replace function public.product_embedding_model()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select model_id from public.product_embedding_settings where id = 1;
$$;

revoke execute on function public.product_embedding_model() from public;
grant execute on function public.product_embedding_model() to anon, authenticated;

-- Same search as migration 20261201000023, now security definer (product_embeddings is admin-only under RLS)
-- with the visibility rule applied inside instead of the admin check.
create or replace function public.search_products_semantic(
  p_query text,
  p_embedding extensions.vector(768),
  p_limit integer default 8
)
returns table (
  id uuid,
  name text,
  slug text,
  short_description text,
  description text,
  features jsonb,
  daily_price_cents integer,
  stock_quantity integer,
  is_active boolean,
  category_name text,
  similarity double precision,
  text_rank real,
  relevance double precision
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin boolean := private.is_admin();
begin
  if p_query is null or char_length(btrim(p_query)) < 2 then
    raise exception 'QUERY_TOO_SHORT';
  end if;
  if char_length(p_query) > 200 then
    raise exception 'QUERY_TOO_LONG';
  end if;

  return query
  with query_terms as (
    select websearch_to_tsquery('french', p_query) as tsq
  ), vector_candidates as (
    select e.product_id
    from public.product_embeddings e
    join public.products p on p.id = e.product_id
    where p.is_active or v_admin
    order by e.embedding <=> p_embedding
    limit 50
  ), text_candidates as (
    select p.id
    from public.products p
    join public.categories c on c.id = p.category_id
    cross join query_terms
    where (p.is_active or v_admin)
      and (to_tsvector('french', coalesce(p.name, '') || ' ' ||
        coalesce(p.short_description, '') || ' ' || coalesce(p.description, '') || ' ' ||
        coalesce(c.name, '') || ' ' || coalesce(p.features::text, '')) @@ query_terms.tsq
        or p.name ilike '%' || p_query || '%')
    order by ts_rank_cd(
      to_tsvector('french', coalesce(p.name, '') || ' ' ||
        coalesce(p.short_description, '') || ' ' || coalesce(p.description, '') || ' ' ||
        coalesce(c.name, '') || ' ' || coalesce(p.features::text, '')),
      query_terms.tsq
    ) desc
    limit 50
  ), candidate_ids as (
    select product_id as id from vector_candidates
    union
    select id from text_candidates
  ), candidates as (
    select
      p.id, p.name, p.slug, p.short_description, p.description, p.features,
      p.daily_price_cents, p.stock_quantity, p.is_active, c.name as category_name,
      case when e.embedding is null then 0::double precision
           else greatest(0::double precision, 1 - (e.embedding <=> p_embedding)) end as similarity,
      ts_rank_cd(
        to_tsvector('french', coalesce(p.name, '') || ' ' ||
          coalesce(p.short_description, '') || ' ' || coalesce(p.description, '') || ' ' ||
          coalesce(c.name, '') || ' ' || coalesce(p.features::text, '')),
        query_terms.tsq
      ) as text_rank,
      p.name ilike '%' || p_query || '%' as exact_name_match
    from candidate_ids ids
    join public.products p on p.id = ids.id
    join public.categories c on c.id = p.category_id
    left join public.product_embeddings e on e.product_id = p.id
    cross join query_terms
    where p.is_active or v_admin
  )
  select
    candidates.id, candidates.name, candidates.slug, candidates.short_description,
    candidates.description, candidates.features, candidates.daily_price_cents,
    candidates.stock_quantity, candidates.is_active, candidates.category_name,
    candidates.similarity, candidates.text_rank,
    least(1::double precision,
      0.65 * candidates.similarity +
      0.25 * (candidates.text_rank::double precision /
        (candidates.text_rank::double precision + 0.05)) +
      case when candidates.exact_name_match then 0.10 else 0 end
    ) as relevance
  from candidates
  order by relevance desc, is_active desc, name asc
  limit greatest(1, least(coalesce(p_limit, 8), 20));
end;
$$;

revoke execute on function public.search_products_semantic(text, extensions.vector, integer) from public;
grant execute on function public.search_products_semantic(text, extensions.vector, integer) to anon, authenticated;
