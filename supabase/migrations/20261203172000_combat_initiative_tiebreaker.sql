alter table public.combatants
  add column if not exists initiative_base integer not null default 0;

update public.combatants as combatants
set initiative_base = case
  when private_state.state ->> 'initBonus' ~ '^-?[0-9]+$'
    then (private_state.state ->> 'initBonus')::integer
  else 0
end
from public.combatant_private_state as private_state
where private_state.combatant_id = combatants.id;

drop index if exists public.combatants_combat_order_idx;

create index combatants_combat_order_idx
  on public.combatants (combat_id, initiative desc, initiative_base desc, name);
