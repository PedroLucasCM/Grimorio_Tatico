alter table public.campaigns
  add column if not exists system_id text not null default 'ecos_gaia';

alter table public.campaigns
  drop constraint if exists campaigns_system_id_check;

alter table public.campaigns
  add constraint campaigns_system_id_check
  check (system_id in ('ecos_gaia', 'dnd_5e', 'tormenta20'));

grant insert (name, system_id, created_by) on public.campaigns to authenticated;
