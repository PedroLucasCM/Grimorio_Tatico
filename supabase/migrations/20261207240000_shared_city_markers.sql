alter table public.campaign_maps
  add column if not exists public_cities jsonb not null default '[]'::jsonb
    check (jsonb_typeof(public_cities) = 'array');
