alter table public.combat_sessions
  add column if not exists grid_cols integer not null default 20 check (grid_cols between 5 and 60),
  add column if not exists grid_rows integer not null default 15 check (grid_rows between 5 and 60);

alter table public.combatants
  add column if not exists grid_x integer not null default 0 check (grid_x >= 0),
  add column if not exists grid_y integer not null default 0 check (grid_y >= 0);

grant insert (grid_cols, grid_rows) on public.combat_sessions to authenticated;
grant update (grid_cols, grid_rows) on public.combat_sessions to authenticated;

create or replace function public.move_combatant_token(
  p_combat_id uuid,
  p_combatant_id text,
  p_grid_x integer,
  p_grid_y integer
)
returns table (
  combatant_id text,
  grid_x integer,
  grid_y integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  session_row public.combat_sessions%rowtype;
  target_row public.combatants%rowtype;
  clamped_x integer;
  clamped_y integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select *
    into session_row
  from public.combat_sessions
  where id = p_combat_id
    and status = 'active';

  if not found then
    raise exception 'Active combat session not found';
  end if;

  if not public.is_campaign_member(session_row.campaign_id) then
    raise exception 'Only campaign members can move tokens';
  end if;

  select *
    into target_row
  from public.combatants
  where id = p_combatant_id
    and combat_id = p_combat_id
    and campaign_id = session_row.campaign_id;

  if not found then
    raise exception 'Combatant not found in this combat';
  end if;

  if not (
    public.is_campaign_master(session_row.campaign_id)
    or target_row.owner_user_id = auth.uid()
  ) then
    raise exception 'You can only move your own character token';
  end if;

  clamped_x := greatest(0, least(coalesce(p_grid_x, 0), session_row.grid_cols - 1));
  clamped_y := greatest(0, least(coalesce(p_grid_y, 0), session_row.grid_rows - 1));

  update public.combatants
  set grid_x = clamped_x,
      grid_y = clamped_y
  where id = p_combatant_id
    and combat_id = p_combat_id;

  return query select p_combatant_id, clamped_x, clamped_y;
end;
$$;

revoke all on function public.move_combatant_token(uuid, text, integer, integer) from public, anon;
grant execute on function public.move_combatant_token(uuid, text, integer, integer) to authenticated;
