-- Semantic product search for Eric, backed by Gemini embeddings and pgvector.
create extension if not exists vector with schema extensions;

create table public.product_embeddings (
  product_id uuid primary key references public.products(id) on delete cascade,
  content_hash text not null,
  embedding_model text not null,
  embedding extensions.vector(768) not null,
  updated_at timestamptz not null default now()
);

create index product_embeddings_hnsw_idx
  on public.product_embeddings using hnsw (embedding extensions.vector_cosine_ops);

create table public.product_embedding_jobs (
  product_id uuid primary key references public.products(id) on delete cascade,
  queued_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text
);

alter table public.product_embeddings enable row level security;
alter table public.product_embedding_jobs enable row level security;
revoke all on public.product_embeddings, public.product_embedding_jobs from anon, authenticated;
grant select, insert, update, delete on public.product_embeddings, public.product_embedding_jobs to authenticated;
grant all on public.product_embeddings, public.product_embedding_jobs to service_role;

create policy product_embeddings_admin on public.product_embeddings
  for all to authenticated using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy product_embedding_jobs_admin on public.product_embedding_jobs
  for all to authenticated using ((select private.is_admin()))
  with check ((select private.is_admin()));

create or replace function private.queue_product_embedding()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.product_embedding_jobs (product_id, queued_at, attempts, last_error)
  values (new.id, now(), 0, null)
  on conflict (product_id) do update
    set queued_at = excluded.queued_at, attempts = 0, last_error = null;
  return new;
end;
$$;

create trigger products_queue_embedding
  after insert or update of name, slug, category_id, short_description, description, features, is_active
  on public.products
  for each row execute function private.queue_product_embedding();

insert into public.product_embedding_jobs (product_id)
select id from public.products
on conflict (product_id) do nothing;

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
security invoker
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_query is null or char_length(btrim(p_query)) < 2 then
    raise exception 'QUERY_TOO_SHORT';
  end if;

  return query
  with query_terms as (
    select websearch_to_tsquery('french', p_query) as tsq
  ), vector_candidates as (
    select e.product_id
    from public.product_embeddings e
    order by e.embedding <=> p_embedding
    limit 50
  ), text_candidates as (
    select p.id
    from public.products p
    join public.categories c on c.id = p.category_id
    cross join query_terms
    where to_tsvector('french', coalesce(p.name, '') || ' ' ||
      coalesce(p.short_description, '') || ' ' || coalesce(p.description, '') || ' ' ||
      coalesce(c.name, '') || ' ' || coalesce(p.features::text, '')) @@ query_terms.tsq
      or p.name ilike '%' || p_query || '%'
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

-- A category label is part of each product's semantic document.
create or replace function private.queue_category_products_embedding()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.product_embedding_jobs (product_id, queued_at, attempts, last_error)
  select p.id, now(), 0, null
  from public.products p
  where p.category_id = new.id
  on conflict (product_id) do update
    set queued_at = excluded.queued_at, attempts = 0, last_error = null;
  return new;
end;
$$;

create trigger categories_queue_product_embeddings
  after update of name on public.categories
  for each row when (new.name is distinct from old.name)
  execute function private.queue_category_products_embedding();

revoke execute on function public.search_products_semantic(text, extensions.vector, integer) from public, anon;
grant execute on function public.search_products_semantic(text, extensions.vector, integer) to authenticated;
