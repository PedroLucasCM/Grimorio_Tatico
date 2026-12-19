-- Initial Grimorio Tatico schema for Supabase.
-- Run once in the Supabase SQL Editor before connecting the app.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.campaign_members (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  member_role text not null check (member_role in ('master', 'player')),
  joined_at timestamptz not null default now(),
  primary key (campaign_id, user_id)
);

create table public.campaign_invites (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  invite_code uuid not null unique default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  created_at timestamptz not null default now()
);

create table public.campaign_maps (
  campaign_id uuid primary key references public.campaigns (id) on delete cascade,
  image_path text,
  azgaar_json_path text,
  public_cities jsonb not null default '[]'::jsonb
    check (jsonb_typeof(public_cities) = 'array'),
  public_map_layers jsonb not null default '{"cities":[],"rivers":[],"routes":[]}'::jsonb
    check (jsonb_typeof(public_map_layers) = 'object')
);

create table public.campaign_documents (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  doc_type text not null default 'note' check (doc_type in ('note', 'pdf')),
  content text not null default '',
  pdf_path text,
  pdf_filename text,
  pdf_size_bytes bigint check (pdf_size_bytes is null or pdf_size_bytes > 0),
  is_shared boolean not null default false,
  shared_with_user_ids uuid[] not null default '{}'::uuid[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaign_documents_type_payload_chk check (
    (doc_type = 'note' and pdf_path is null)
    or (doc_type = 'pdf' and pdf_path is not null)
  )
);

create index campaign_documents_campaign_updated_idx
  on public.campaign_documents (campaign_id, updated_at desc);

create table public.characters (
  id text primary key,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  owner_user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  character_type text not null default 'Jogador',
  sheet_data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(sheet_data) = 'object'),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index characters_campaign_owner_idx
  on public.characters (campaign_id, owner_user_id);

create table public.shared_character_cards (
  character_id text primary key references public.characters (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  name text not null,
  race text not null default '',
  owner_profile_id uuid references public.profiles (id) on delete set null,
  is_player_character boolean not null default false,
  avatar text,
  shared_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(shared_fields) = 'object')
);

create index shared_character_cards_campaign_idx
  on public.shared_character_cards (campaign_id);

alter table public.shared_character_cards replica identity full;

create table public.combat_sessions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  round integer not null default 1 check (round > 0),
  turn_index integer not null default 0 check (turn_index >= 0),
  grid_cols integer not null default 20 check (grid_cols between 5 and 60),
  grid_rows integer not null default 15 check (grid_rows between 5 and 60),
  revision bigint not null default 0 check (revision >= 0),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  updated_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, campaign_id)
);

create unique index combat_sessions_one_active_per_campaign_idx
  on public.combat_sessions (campaign_id)
  where status = 'active';

create table public.combatants (
  id text primary key,
  campaign_id uuid not null,
  combat_id uuid not null,
  character_id text references public.characters (id) on delete set null,
  owner_user_id uuid references public.profiles (id) on delete set null,
  name text not null,
  character_type text not null,
  initiative integer not null,
  initiative_base integer not null default 0,
  grid_x integer not null default 0 check (grid_x >= 0),
  grid_y integer not null default 0 check (grid_y >= 0),
  conditions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(conditions) = 'array'),
  created_at timestamptz not null default now(),
  unique (id, campaign_id),
  foreign key (combat_id, campaign_id)
    references public.combat_sessions (id, campaign_id) on delete cascade
);

create index combatants_combat_order_idx
  on public.combatants (combat_id, initiative desc, initiative_base desc, name);

create table public.combatant_private_state (
  combatant_id text primary key,
  campaign_id uuid not null,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  updated_at timestamptz not null default now(),
  foreign key (combatant_id, campaign_id)
    references public.combatants (id, campaign_id) on delete cascade
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger campaigns_set_updated_at
before update on public.campaigns
for each row execute function public.set_updated_at();

create trigger characters_set_updated_at
before update on public.characters
for each row execute function public.set_updated_at();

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

revoke all on function public.shared_character_card_fields(jsonb, text) from public, anon, authenticated;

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

create trigger characters_sync_shared_card
after insert or update or delete on public.characters
for each row execute function public.sync_shared_character_card();

create trigger combat_sessions_set_updated_at
before update on public.combat_sessions
for each row execute function public.set_updated_at();

create trigger combatant_private_state_set_updated_at
before update on public.combatant_private_state
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested_name text;
begin
  requested_name := left(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 60);
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(requested_name, left(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 60), 'Jogador')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.profiles (id, display_name)
select
  users.id,
  coalesce(
    left(nullif(btrim(users.raw_user_meta_data ->> 'display_name'), ''), 60),
    left(nullif(split_part(coalesce(users.email, ''), '@', 1), ''), 60),
    'Jogador'
  )
from auth.users as users
on conflict (id) do nothing;

create or replace function public.handle_new_campaign()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.campaign_members (campaign_id, user_id, member_role)
  values (new.id, new.created_by, 'master');
  return new;
end;
$$;

create trigger on_campaign_created
after insert on public.campaigns
for each row execute function public.handle_new_campaign();

create or replace function public.is_campaign_member(
  target_campaign_id uuid,
  target_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when target_user_id = auth.uid() then exists (
      select 1
      from public.campaign_members as members
      where members.campaign_id = target_campaign_id
        and members.user_id = auth.uid()
    )
    when exists (
      select 1
      from public.campaign_members as masters
      where masters.campaign_id = target_campaign_id
        and masters.user_id = auth.uid()
        and masters.member_role = 'master'
    ) then exists (
      select 1
      from public.campaign_members as members
      where members.campaign_id = target_campaign_id
        and members.user_id = target_user_id
    )
    else false
  end;
$$;

create or replace function public.is_campaign_master(target_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.campaign_members as members
    where members.campaign_id = target_campaign_id
      and members.user_id = auth.uid()
      and members.member_role = 'master'
  );
$$;

create or replace function public.shares_campaign_with(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.campaign_members as current_member
    join public.campaign_members as other_member
      on other_member.campaign_id = current_member.campaign_id
    where current_member.user_id = auth.uid()
      and other_member.user_id = target_user_id
  );
$$;

create or replace function public.is_combatant_owner(
  target_combatant_id text,
  target_campaign_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.combatants as combatants
    where combatants.id = target_combatant_id
      and combatants.campaign_id = target_campaign_id
      and combatants.owner_user_id = auth.uid()
  );
$$;

create or replace function public.join_campaign(target_invite_code uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invite public.campaign_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to join a campaign.';
  end if;

  select *
    into invite
    from public.campaign_invites
   where invite_code = target_invite_code
     and (expires_at is null or expires_at > now())
     and (max_uses is null or uses_count < max_uses)
   for update;

  if not found then
    raise exception 'The campaign invite is invalid or expired.';
  end if;

  if exists (
    select 1
    from public.campaign_members
    where campaign_id = invite.campaign_id
      and user_id = auth.uid()
  ) then
    return invite.campaign_id;
  end if;

  insert into public.campaign_members (campaign_id, user_id, member_role)
  values (invite.campaign_id, auth.uid(), 'player');

  update public.campaign_invites
     set uses_count = uses_count + 1
   where id = invite.id;

  return invite.campaign_id;
end;
$$;

create or replace function public.end_player_turn(
  target_campaign_id uuid,
  target_combatant_id text,
  expected_turn_index integer,
  next_round integer,
  next_turn_index integer
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  active_session public.combat_sessions%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  if not public.is_campaign_member(target_campaign_id) then
    raise exception 'Você não faz parte desta campanha.';
  end if;

  select *
    into active_session
    from public.combat_sessions
   where campaign_id = target_campaign_id
     and status = 'active'
   for update;

  if not found then
    raise exception 'Nenhum combate ativo nesta campanha.';
  end if;

  if active_session.turn_index <> expected_turn_index then
    raise exception 'O turno atual já foi alterado.';
  end if;

  if not exists (
    select 1
    from public.combatants
    where id = target_combatant_id
      and combat_id = active_session.id
      and campaign_id = target_campaign_id
      and owner_user_id = auth.uid()
  ) then
    raise exception 'Apenas o dono deste personagem pode encerrar o turno.';
  end if;

  if next_turn_index < 0 or next_round < active_session.round or next_round > active_session.round + 1 then
    raise exception 'Índice de turno ou rodada inválido.';
  end if;

  update public.combat_sessions
     set round = next_round,
         turn_index = next_turn_index,
         updated_by = auth.uid()
   where id = active_session.id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_members enable row level security;
alter table public.campaign_invites enable row level security;
alter table public.campaign_maps enable row level security;
alter table public.characters enable row level security;
alter table public.shared_character_cards enable row level security;
alter table public.combat_sessions enable row level security;
alter table public.combatants enable row level security;
alter table public.combatant_private_state enable row level security;

create policy "Profiles are visible to self and campaign peers"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_campaign_with(id));

create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "Campaign members read their campaigns"
  on public.campaigns for select to authenticated
  using (created_by = auth.uid() or public.is_campaign_member(id));

create policy "Authenticated users create campaigns"
  on public.campaigns for insert to authenticated
  with check (created_by = auth.uid());

create policy "Masters update campaigns"
  on public.campaigns for update to authenticated
  using (public.is_campaign_master(id))
  with check (public.is_campaign_master(id));

create policy "Masters delete campaigns"
  on public.campaigns for delete to authenticated
  using (public.is_campaign_master(id));

create policy "Campaign members read campaign membership"
  on public.campaign_members for select to authenticated
  using (public.is_campaign_member(campaign_id));

create policy "Masters manage campaign members"
  on public.campaign_members for all to authenticated
  using (public.is_campaign_master(campaign_id))
  with check (public.is_campaign_master(campaign_id));

create policy "Masters read campaign invites"
  on public.campaign_invites for select to authenticated
  using (public.is_campaign_master(campaign_id));

create policy "Masters create campaign invites"
  on public.campaign_invites for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_campaign_master(campaign_id)
  );

create policy "Masters update campaign invites"
  on public.campaign_invites for update to authenticated
  using (public.is_campaign_master(campaign_id))
  with check (public.is_campaign_master(campaign_id));

create policy "Masters delete campaign invites"
  on public.campaign_invites for delete to authenticated
  using (public.is_campaign_master(campaign_id));

create policy "Campaign members read campaign maps"
  on public.campaign_maps for select to authenticated
  using (public.is_campaign_member(campaign_id));

create policy "Masters manage campaign maps"
  on public.campaign_maps for all to authenticated
  using (public.is_campaign_master(campaign_id))
  with check (public.is_campaign_master(campaign_id));

create policy "Masters and owners read characters"
  on public.characters for select to authenticated
  using (
    public.is_campaign_master(campaign_id)
    or (owner_user_id = auth.uid() and public.is_campaign_member(campaign_id))
  );

create policy "Campaign members read shared character cards"
  on public.shared_character_cards for select to authenticated
  using (public.is_campaign_member(campaign_id));

create policy "Masters assign characters and players create their own"
  on public.characters for insert to authenticated
  with check (
    public.is_campaign_member(campaign_id)
    and (owner_user_id is null or public.is_campaign_member(campaign_id, owner_user_id))
    and (
      public.is_campaign_master(campaign_id)
      or (owner_user_id = auth.uid() and created_by = auth.uid())
    )
  );

create policy "Masters and owners update characters"
  on public.characters for update to authenticated
  using (
    public.is_campaign_master(campaign_id)
    or (owner_user_id = auth.uid() and public.is_campaign_member(campaign_id))
  )
  with check (
    public.is_campaign_member(campaign_id)
    and (owner_user_id is null or public.is_campaign_member(campaign_id, owner_user_id))
    and (
      public.is_campaign_master(campaign_id)
      or owner_user_id = auth.uid()
    )
  );

create policy "Masters and owners delete characters"
  on public.characters for delete to authenticated
  using (
    public.is_campaign_master(campaign_id)
    or (owner_user_id = auth.uid() and public.is_campaign_member(campaign_id))
  );

create policy "Campaign members read combat sessions"
  on public.combat_sessions for select to authenticated
  using (public.is_campaign_member(campaign_id));

create policy "Masters manage combat sessions"
  on public.combat_sessions for all to authenticated
  using (public.is_campaign_master(campaign_id))
  with check (public.is_campaign_master(campaign_id));

create policy "Campaign members read public combatant fields"
  on public.combatants for select to authenticated
  using (public.is_campaign_member(campaign_id));

create policy "Masters manage combatants"
  on public.combatants for all to authenticated
  using (public.is_campaign_master(campaign_id))
  with check (public.is_campaign_master(campaign_id));

create policy "Masters and owners read private combatant state"
  on public.combatant_private_state for select to authenticated
  using (
    public.is_campaign_master(campaign_id)
    or public.is_combatant_owner(combatant_id, campaign_id)
  );

create policy "Masters manage private combatant state"
  on public.combatant_private_state for all to authenticated
  using (public.is_campaign_master(campaign_id))
  with check (public.is_campaign_master(campaign_id));

alter table public.campaign_documents enable row level security;

create trigger campaign_documents_set_updated_at
before update on public.campaign_documents
for each row execute function public.set_updated_at();

create policy "Campaign members read own or shared documents"
  on public.campaign_documents for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (
      author_user_id = auth.uid()
      or (
        is_shared = true
        and (
          public.is_campaign_master(campaign_id)
          or cardinality(shared_with_user_ids) = 0
          or auth.uid() = any(shared_with_user_ids)
        )
      )
    )
  );

create policy "Campaign members create notes and masters create shared or pdf documents"
  on public.campaign_documents for insert to authenticated
  with check (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
    and (
      public.is_campaign_master(campaign_id)
      or (
        doc_type = 'note'
        and pdf_path is null
        and is_shared = false
        and cardinality(shared_with_user_ids) = 0
      )
    )
  );

create policy "Authors update their documents"
  on public.campaign_documents for update to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
  )
  with check (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
    and (
      public.is_campaign_master(campaign_id)
      or (
        doc_type = 'note'
        and pdf_path is null
        and is_shared = false
        and cardinality(shared_with_user_ids) = 0
      )
    )
  );

create policy "Authors delete their documents"
  on public.campaign_documents for delete to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
  );

revoke all on table
  public.profiles,
  public.campaigns,
  public.campaign_members,
  public.campaign_invites,
  public.campaign_maps,
  public.campaign_documents,
  public.characters,
  public.shared_character_cards,
  public.combat_sessions,
  public.combatants,
  public.combatant_private_state
from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select, delete on public.campaigns to authenticated;
grant insert (name, created_by) on public.campaigns to authenticated;
grant update (name) on public.campaigns to authenticated;
grant select, insert, update, delete on public.campaign_members to authenticated;
grant select, insert, update, delete on public.campaign_maps to authenticated;
grant select, insert, update, delete on public.campaign_documents to authenticated;
grant select, delete on public.campaign_invites to authenticated;
grant insert (campaign_id, expires_at, max_uses) on public.campaign_invites to authenticated;
grant update (expires_at, max_uses) on public.campaign_invites to authenticated;
grant select, delete on public.characters to authenticated;
grant insert (id, campaign_id, owner_user_id, name, character_type, sheet_data)
  on public.characters to authenticated;
grant update (owner_user_id, name, character_type, sheet_data)
  on public.characters to authenticated;
grant select on public.shared_character_cards to authenticated;
grant select, delete on public.combat_sessions to authenticated;
grant insert (campaign_id, status, round, turn_index, grid_cols, grid_rows) on public.combat_sessions to authenticated;
grant update (status, round, turn_index, grid_cols, grid_rows, revision, updated_by) on public.combat_sessions to authenticated;
grant select, insert, update, delete on public.combatants to authenticated;
grant select, insert, update, delete on public.combatant_private_state to authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_new_campaign() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.sync_shared_character_card() from public, anon, authenticated;
revoke all on function public.is_campaign_member(uuid, uuid) from public, anon;
revoke all on function public.is_campaign_master(uuid) from public, anon;
revoke all on function public.shares_campaign_with(uuid) from public, anon;
revoke all on function public.is_combatant_owner(text, uuid) from public, anon;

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

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-maps', 'campaign-maps', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'application/json'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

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

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-documents', 'campaign-documents', false, 20971520, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Campaign members read accessible document files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'campaign-documents'
    and public.is_campaign_member(((storage.foldername(name))[1])::uuid)
    and (
      public.is_campaign_master(((storage.foldername(name))[1])::uuid)
      or exists (
        select 1
        from public.campaign_documents d
        where d.pdf_path = name
          and d.campaign_id = ((storage.foldername(name))[1])::uuid
          and d.is_shared = true
          and (
            cardinality(d.shared_with_user_ids) = 0
            or auth.uid() = any(d.shared_with_user_ids)
          )
      )
    )
  );

create policy "Masters upload campaign document files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'campaign-documents'
    and public.is_campaign_master(((storage.foldername(name))[1])::uuid)
  );

create policy "Masters delete campaign document files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'campaign-documents'
    and public.is_campaign_master(((storage.foldername(name))[1])::uuid)
  );

revoke all on function public.join_campaign(uuid) from public, anon;
revoke all on function public.end_player_turn(uuid, text, integer, integer, integer) from public, anon;

grant execute on function public.is_campaign_member(uuid, uuid) to authenticated;
grant execute on function public.is_campaign_master(uuid) to authenticated;
grant execute on function public.shares_campaign_with(uuid) to authenticated;
grant execute on function public.is_combatant_owner(text, uuid) to authenticated;
grant execute on function public.join_campaign(uuid) to authenticated;
grant execute on function public.end_player_turn(uuid, text, integer, integer, integer) to authenticated;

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

create table public.campaign_feed_events (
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

create index campaign_feed_events_campaign_created_idx
  on public.campaign_feed_events (campaign_id, created_at desc);

alter table public.campaign_feed_events enable row level security;
alter table public.campaign_feed_events replica identity full;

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
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'combat_sessions'
    ) then
      execute 'alter publication supabase_realtime add table public.combat_sessions';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'combatants'
    ) then
      execute 'alter publication supabase_realtime add table public.combatants';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'combatant_private_state'
    ) then
      execute 'alter publication supabase_realtime add table public.combatant_private_state';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaign_maps'
    ) then
      execute 'alter publication supabase_realtime add table public.campaign_maps';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaign_documents'
    ) then
      execute 'alter publication supabase_realtime add table public.campaign_documents';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaign_feed_events'
    ) then
      execute 'alter publication supabase_realtime add table public.campaign_feed_events';
    end if;
  end if;
end;
$$;
