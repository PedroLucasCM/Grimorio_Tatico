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
      new.owner_user_id,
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

update public.shared_character_cards as shared_cards
set owner_profile_id = characters.owner_user_id
from public.characters as characters
where characters.id = shared_cards.character_id;
