alter table public.campaign_maps
  alter column image_path drop not null,
  add column if not exists azgaar_json_path text;

update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'application/json']
where id = 'campaign-maps';
