-- ESIL-LOCATION — storage buckets. Public read, admin-only write, size and MIME limits enforced by Storage.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('catalog', 'catalog', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('branding', 'branding', true, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy storage_admin_select on storage.objects for select to authenticated
  using (bucket_id in ('catalog', 'branding') and (select private.is_admin()));
create policy storage_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('catalog', 'branding') and (select private.is_admin()));
create policy storage_admin_update on storage.objects for update to authenticated
  using (bucket_id in ('catalog', 'branding') and (select private.is_admin()))
  with check (bucket_id in ('catalog', 'branding') and (select private.is_admin()));
create policy storage_admin_delete on storage.objects for delete to authenticated
  using (bucket_id in ('catalog', 'branding') and (select private.is_admin()));
