create table if not exists public.shared_character_cards (
  character_id text primary key references public.characters (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  name text not null,
  race text not null default ''
);

create index if not exists shared_character_cards_campaign_idx
  on public.shared_character_cards (campaign_id);

alter table public.shared_character_cards enable row level security;
alter table public.shared_character_cards replica identity full;

drop policy if exists "Campaign members read shared character cards"
  on public.shared_character_cards;

create policy "Campaign members read shared character cards"
  on public.shared_character_cards for select to authenticated
  using (public.is_campaign_member(campaign_id));

revoke all on table public.shared_character_cards from anon, authenticated;
grant select on public.shared_character_cards to authenticated;

create or replace function public.sync_shared_character_card()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.shared_character_cards where character_id = old.id;
    return old;
  end if;

  if new.sheet_data ->> 'showToPlayers' = 'true' then
    insert into public.shared_character_cards (character_id, campaign_id, name, race)
    values (
      new.id,
      new.campaign_id,
      new.name,
      coalesce(new.sheet_data ->> 'race', '')
    )
    on conflict (character_id) do update
      set campaign_id = excluded.campaign_id,
          name = excluded.name,
          race = excluded.race;
  else
    delete from public.shared_character_cards where character_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_shared_character_card() from public, anon, authenticated;

drop trigger if exists characters_sync_shared_card on public.characters;

create trigger characters_sync_shared_card
after insert or update or delete on public.characters
for each row execute function public.sync_shared_character_card();

insert into public.shared_character_cards (character_id, campaign_id, name, race)
select
  characters.id,
  characters.campaign_id,
  characters.name,
  coalesce(characters.sheet_data ->> 'race', '')
from public.characters as characters
where characters.sheet_data ->> 'showToPlayers' = 'true'
on conflict (character_id) do update
  set campaign_id = excluded.campaign_id,
      name = excluded.name,
      race = excluded.race;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'shared_character_cards'
    ) then
    execute 'alter publication supabase_realtime add table public.shared_character_cards';
  end if;
end;
$$;
