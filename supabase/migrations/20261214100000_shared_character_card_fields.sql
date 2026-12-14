alter table public.shared_character_cards
  add column if not exists avatar text,
  add column if not exists shared_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(shared_fields) = 'object');

create or replace function public.shared_character_card_fields(
  sheet_data jsonb,
  character_type text
)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'type', case
      when sheet_data #>> '{sharedFields,type}' = 'true' then to_jsonb(character_type)
    end,
    'characterClass', case
      when sheet_data #>> '{sharedFields,characterClass}' = 'true' then sheet_data -> 'characterClass'
    end,
    'god', case
      when sheet_data #>> '{sharedFields,god}' = 'true' then sheet_data -> 'god'
    end,
    'hp', case
      when sheet_data #>> '{sharedFields,hp}' = 'true' then jsonb_build_object(
        'current', coalesce(sheet_data -> 'hpCurrent', sheet_data -> 'hpMax', '0'::jsonb),
        'max', coalesce(sheet_data -> 'hpMax', '0'::jsonb)
      )
    end,
    'resource', case
      when sheet_data #>> '{sharedFields,resource}' = 'true' then jsonb_build_object(
        'current', coalesce(sheet_data -> 'resourceCurrent', sheet_data -> 'resourceMax', '0'::jsonb),
        'max', coalesce(sheet_data -> 'resourceMax', '0'::jsonb)
      )
    end,
    'defense', case
      when sheet_data #>> '{sharedFields,defense}' = 'true' then coalesce(sheet_data -> 'defense', '10'::jsonb)
    end
  ));
$$;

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
      is_player_character,
      avatar,
      shared_fields
    )
    values (
      new.id,
      new.campaign_id,
      new.name,
      coalesce(new.sheet_data ->> 'race', ''),
      new.owner_user_id,
      new.character_type = 'Jogador',
      nullif(new.sheet_data ->> 'avatar', ''),
      public.shared_character_card_fields(new.sheet_data, new.character_type)
    )
    on conflict (character_id) do update
      set campaign_id = excluded.campaign_id,
          name = excluded.name,
          race = excluded.race,
          owner_profile_id = excluded.owner_profile_id,
          is_player_character = excluded.is_player_character,
          avatar = excluded.avatar,
          shared_fields = excluded.shared_fields;
  else
    delete from public.shared_character_cards where character_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.shared_character_card_fields(jsonb, text) from public, anon, authenticated;
revoke all on function public.sync_shared_character_card() from public, anon, authenticated;

update public.shared_character_cards as shared_cards
set avatar = nullif(characters.sheet_data ->> 'avatar', ''),
    shared_fields = public.shared_character_card_fields(characters.sheet_data, characters.character_type)
from public.characters as characters
where characters.id = shared_cards.character_id;
