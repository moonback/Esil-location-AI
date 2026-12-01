-- ESIL-LOCATION — Row Level Security. Every table is closed by default; policies open what each role needs.

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.quote_requests enable row level security;
alter table public.quote_items enable row level security;
alter table public.quote_request_notes enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items_pricing enable row level security;
alter table public.rentals enable row level security;
alter table public.rental_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.company_settings enable row level security;
alter table public.notification_log enable row level security;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------- table privileges (defense in depth)
revoke all on all tables in schema public from anon, authenticated;
grant select on public.categories, public.products, public.product_images, public.company_settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
revoke update, delete on public.audit_log, public.notification_log from authenticated;
revoke insert on public.audit_log, public.notification_log, public.stock_movements from authenticated;

-- ---------------------------------------------------------------- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

-- ---------------------------------------------------------------- catalog (public read)
create policy categories_read on public.categories for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy categories_admin_insert on public.categories for insert to authenticated
  with check ((select private.is_admin()));
create policy categories_admin_update on public.categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy categories_admin_delete on public.categories for delete to authenticated
  using ((select private.is_admin()));

create policy products_read on public.products for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy products_admin_insert on public.products for insert to authenticated
  with check ((select private.is_admin()));
create policy products_admin_update on public.products for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy products_admin_delete on public.products for delete to authenticated
  using ((select private.is_admin()));

create policy product_images_read on public.product_images for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_id and p.is_active)
    or (select private.is_admin())
  );
create policy product_images_admin_insert on public.product_images for insert to authenticated
  with check ((select private.is_admin()));
create policy product_images_admin_update on public.product_images for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy product_images_admin_delete on public.product_images for delete to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------- quote requests (insert only via RPC)
create policy quote_requests_select on public.quote_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy quote_requests_admin_update on public.quote_requests for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy quote_requests_admin_delete on public.quote_requests for delete to authenticated
  using ((select private.is_admin()));

create policy quote_items_select on public.quote_items for select to authenticated
  using (
    exists (
      select 1 from public.quote_requests r
       where r.id = quote_request_id and r.user_id = (select auth.uid())
    )
    or (select private.is_admin())
  );
create policy quote_items_admin_write on public.quote_items for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy quote_request_notes_admin on public.quote_request_notes for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------- quotes (customers see sent quotes only)
create policy quotes_select on public.quotes for select to authenticated
  using ((user_id = (select auth.uid()) and status <> 'draft') or (select private.is_admin()));
create policy quotes_admin_insert on public.quotes for insert to authenticated
  with check ((select private.is_admin()));
create policy quotes_admin_update on public.quotes for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy quotes_admin_delete on public.quotes for delete to authenticated
  using ((select private.is_admin()));

create policy quote_items_pricing_select on public.quote_items_pricing for select to authenticated
  using (
    exists (
      select 1 from public.quotes q
       where q.id = quote_id and q.user_id = (select auth.uid()) and q.status <> 'draft'
    )
    or (select private.is_admin())
  );
create policy quote_items_pricing_admin_write on public.quote_items_pricing for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------- rentals & stock (admin only, never deleted)
create policy rentals_admin_select on public.rentals for select to authenticated
  using ((select private.is_admin()));
create policy rentals_admin_update on public.rentals for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy rental_items_admin on public.rental_items for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy stock_movements_admin_select on public.stock_movements for select to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------- settings & logs
create policy company_settings_read on public.company_settings for select to anon, authenticated
  using (true);
create policy company_settings_admin_update on public.company_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy notification_log_admin_select on public.notification_log for select to authenticated
  using ((select private.is_admin()));
create policy audit_log_admin_select on public.audit_log for select to authenticated
  using ((select private.is_admin()));
