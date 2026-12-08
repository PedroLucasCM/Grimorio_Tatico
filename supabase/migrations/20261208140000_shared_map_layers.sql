alter table public.campaign_maps
  add column if not exists public_map_layers jsonb not null
    default '{"cities":[],"rivers":[],"routes":[]}'::jsonb
    check (jsonb_typeof(public_map_layers) = 'object');

update public.campaign_maps
set public_map_layers = jsonb_build_object(
  'cities', public_cities,
  'rivers', '[]'::jsonb,
  'routes', '[]'::jsonb
)
where jsonb_array_length(public_cities) > 0;
