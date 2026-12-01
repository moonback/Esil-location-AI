-- Extend the CMS media library with MP4 assets for hero backgrounds.
alter table public.media
  add column media_type text not null default 'image'
  check (media_type in ('image', 'video'));

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4']
where id = 'catalog';
