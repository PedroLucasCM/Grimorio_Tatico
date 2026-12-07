drop policy if exists "Campaign members read campaign map files" on storage.objects;

create policy "Campaign members read campaign map files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'campaign-maps'
    and public.is_campaign_member(((storage.foldername(name))[1])::uuid)
    and (
      lower(name) not like '%.json'
      or public.is_campaign_master(((storage.foldername(name))[1])::uuid)
    )
  );
