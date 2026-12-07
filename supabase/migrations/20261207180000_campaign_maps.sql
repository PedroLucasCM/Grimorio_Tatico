create table public.campaign_maps (
  campaign_id uuid primary key references public.campaigns (id) on delete cascade,
  image_path text not null
);

alter table public.campaign_maps enable row level security;

create policy "Campaign members read campaign maps"
  on public.campaign_maps for select to authenticated
  using (public.is_campaign_member(campaign_id));

create policy "Masters manage campaign maps"
  on public.campaign_maps for all to authenticated
  using (public.is_campaign_master(campaign_id))
  with check (public.is_campaign_master(campaign_id));

revoke all on table public.campaign_maps from anon, authenticated;
grant select, insert, update, delete on public.campaign_maps to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-maps', 'campaign-maps', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Campaign members read campaign map files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'campaign-maps'
    and public.is_campaign_member(((storage.foldername(name))[1])::uuid)
  );

create policy "Masters upload campaign map files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'campaign-maps'
    and public.is_campaign_master(((storage.foldername(name))[1])::uuid)
  );

create policy "Masters delete campaign map files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'campaign-maps'
    and public.is_campaign_master(((storage.foldername(name))[1])::uuid)
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaign_maps'
    ) then
    execute 'alter publication supabase_realtime add table public.campaign_maps';
  end if;
end;
$$;
