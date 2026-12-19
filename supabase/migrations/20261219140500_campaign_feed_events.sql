create table if not exists public.campaign_feed_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  author_name text not null default '',
  event_type text not null default 'combat',
  title text not null default '',
  detail text not null default '',
  reference jsonb check (reference is null or jsonb_typeof(reference) = 'object'),
  badge text not null default '',
  badge_color text not null default '',
  event_time text not null default '',
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists campaign_feed_events_campaign_created_idx
  on public.campaign_feed_events (campaign_id, created_at desc);

alter table public.campaign_feed_events enable row level security;
alter table public.campaign_feed_events replica identity full;

drop policy if exists "Campaign members read shared or own feed events" on public.campaign_feed_events;
create policy "Campaign members read shared or own feed events"
  on public.campaign_feed_events for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (
      is_private = false
      or author_user_id = auth.uid()
      or public.is_campaign_master(campaign_id)
    )
  );

drop policy if exists "Campaign members insert feed events" on public.campaign_feed_events;
create policy "Campaign members insert feed events"
  on public.campaign_feed_events for insert to authenticated
  with check (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
    and (
      is_private = false
      or public.is_campaign_master(campaign_id)
    )
  );

drop policy if exists "Masters or authors delete feed events" on public.campaign_feed_events;
create policy "Masters or authors delete feed events"
  on public.campaign_feed_events for delete to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (
      public.is_campaign_master(campaign_id)
      or author_user_id = auth.uid()
    )
  );

grant select, insert, delete on public.campaign_feed_events to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaign_feed_events'
    ) then
      execute 'alter publication supabase_realtime add table public.campaign_feed_events';
    end if;
  end if;
end;
$$;
