-- ESIL-LOCATION — origin of imported products (e.g. "woo:178" for WooCommerce product 178),
-- so running an import again updates the same products instead of duplicating them.
alter table public.products
  add column external_ref text unique check (char_length(external_ref) <= 80);
