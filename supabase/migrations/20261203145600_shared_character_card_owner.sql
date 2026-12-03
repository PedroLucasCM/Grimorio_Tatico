alter table public.shared_character_cards
  add column if not exists owner_profile_id uuid
    references public.profiles (id) on delete set null,
  add column if not exists is_player_character boolean not null default false;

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
    insert into public.shared_character_cards (
      character_id,
      campaign_id,
      name,
      race,
      owner_profile_id,
      is_player_character
    )
    values (
      new.id,
      new.campaign_id,
      new.name,
      coalesce(new.sheet_data ->> 'race', ''),
      case when new.character_type = 'Jogador' then new.owner_user_id else null end,
      new.character_type = 'Jogador'
    )
    on conflict (character_id) do update
      set campaign_id = excluded.campaign_id,
          name = excluded.name,
          race = excluded.race,
          owner_profile_id = excluded.owner_profile_id,
          is_player_character = excluded.is_player_character;
  else
    delete from public.shared_character_cards where character_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_shared_character_card() from public, anon, authenticated;

insert into public.shared_character_cards (
  character_id,
  campaign_id,
  name,
  race,
  owner_profile_id,
  is_player_character
)
select
  characters.id,
  characters.campaign_id,
  characters.name,
  coalesce(characters.sheet_data ->> 'race', ''),
  case when characters.character_type = 'Jogador' then characters.owner_user_id else null end,
  characters.character_type = 'Jogador'
from public.characters as characters
where characters.sheet_data ->> 'showToPlayers' = 'true'
on conflict (character_id) do update
  set campaign_id = excluded.campaign_id,
      name = excluded.name,
      race = excluded.race,
      owner_profile_id = excluded.owner_profile_id,
      is_player_character = excluded.is_player_character;
