-- FLEXA phase 1 foundation: profiles, geo, friends, presence, rate limits.
-- Rules (spec §3, §9, §10): RLS on every table, deny by default, explicit grants,
-- client writes only where a column grant + RLS + constraints make them safe,
-- everything else through SECURITY DEFINER functions with `search_path = ''`.

create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

-- Same alphabet as packages/core/src/friends.ts (no 0/O, 1/I/L).
create or replace function public.generate_friend_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  bytes bytea := extensions.gen_random_bytes(8);
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
  end loop;
  return code;
end
$$;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.goal as enum ('lose_fat', 'get_stronger', 'endurance', 'stay_healthy');
create type public.fitness_level as enum ('beginner', 'intermediate', 'advanced');
create type public.unit_system as enum ('metric', 'imperial');
create type public.presence_activity as enum ('online', 'training', 'in_match');
create type public.friend_request_status as enum ('pending', 'accepted', 'declined', 'cancelled');

-- ---------------------------------------------------------------------------
-- Geo: cities from GeoNames (cities15000, CC BY 4.0). Countries are ISO codes;
-- their names are rendered client-side with Intl.DisplayNames.
-- ---------------------------------------------------------------------------

create table public.geo_cities (
  id bigint primary key, -- GeoNames geonameid
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  admin1_code text,
  name text not null,
  ascii_name text not null,
  names jsonb not null default '{}'::jsonb, -- localized display names, e.g. {"uz":"Toshkent","ru":"Ташкент"}
  search_text text not null, -- lowercased name + ascii name + alternate names, for search
  latitude double precision not null,
  longitude double precision not null,
  population integer not null default 0,
  timezone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index geo_cities_country_population_idx on public.geo_cities (country_code, population desc);
create index geo_cities_search_trgm_idx on public.geo_cities using gin (search_text extensions.gin_trgm_ops);
create trigger geo_cities_updated_at before update on public.geo_cities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Profiles: public part (visible to signed-in players) ...
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username extensions.citext unique,
  display_name text not null default '' check (char_length(display_name) <= 64),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  country_code char(2) check (country_code ~ '^[A-Z]{2}$'),
  city_id bigint references public.geo_cities (id) on delete set null,
  friend_code text not null unique default public.generate_friend_code(),
  last_seen_at timestamptz,
  activity public.presence_activity,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Mirrors validateNickname() in packages/core/src/profile.ts.
  constraint profiles_username_format check (
    username is null
    or (
      username::text ~ '^[A-Za-z0-9_]{3,20}$'
      and username::text !~ '^[0-9_]+$'
      and lower(username::text) <> all (array[
        'admin', 'administrator', 'flexa', 'flexa_official', 'support', 'help', 'moderator',
        'mod', 'system', 'telegram', 'root', 'null', 'undefined', 'me'
      ])
    )
  )
);

create index profiles_city_idx on public.profiles (city_id);
create index profiles_country_idx on public.profiles (country_code);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- City must belong to the chosen country.
create or replace function public.profiles_check_city()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.city_id is not null then
    if new.country_code is null or not exists (
      select 1 from public.geo_cities c where c.id = new.city_id and c.country_code = new.country_code
    ) then
      raise exception 'city does not belong to country' using errcode = '23514';
    end if;
  end if;
  return new;
end
$$;

create trigger profiles_check_city before insert or update of city_id, country_code on public.profiles
  for each row execute function public.profiles_check_city();

-- ---------------------------------------------------------------------------
-- ... and private part (owner only).
-- ---------------------------------------------------------------------------

create table public.profile_private (
  id uuid primary key references public.profiles (id) on delete cascade,
  telegram_id bigint not null unique,
  telegram_username text,
  locale text not null default 'uz' check (locale ~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?$'),
  goal public.goal,
  fitness_level public.fitness_level,
  birth_year smallint check (birth_year between 1900 and 2100),
  units public.unit_system not null default 'metric',
  timezone text check (timezone is null or char_length(timezone) <= 64),
  bot_can_message boolean not null default false,
  notifications_enabled boolean not null default true,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profile_private_updated_at before update on public.profile_private
  for each row execute function public.set_updated_at();

-- Minimum age 13 (spec §9). Only the birth year is stored, so assume the youngest possible age.
-- Mirrors isOldEnough() in packages/core/src/profile.ts.
create or replace function public.profile_private_check_age()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_year is not null
     and (extract(year from now() at time zone 'utc')::int - new.birth_year - 1) < 13 then
    raise exception 'user is too young' using errcode = '23514';
  end if;
  return new;
end
$$;

create trigger profile_private_check_age before insert or update of birth_year on public.profile_private
  for each row execute function public.profile_private_check_age();

-- New auth users created by our Telegram sign-in carry a trusted app_metadata.telegram_id.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tg_id bigint := nullif(new.raw_app_meta_data ->> 'telegram_id', '')::bigint;
begin
  if tg_id is null then
    return new;
  end if;

  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 64),
    case when (new.raw_user_meta_data ->> 'avatar_url') ~ '^https://'
      then new.raw_user_meta_data ->> 'avatar_url' end
  );

  insert into public.profile_private (id, telegram_id, telegram_username, locale)
  values (
    new.id,
    tg_id,
    new.raw_user_meta_data ->> 'telegram_username',
    coalesce(nullif(new.raw_user_meta_data ->> 'locale', ''), 'uz')
  );

  return new;
end
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- Friends
-- ---------------------------------------------------------------------------

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  status public.friend_request_status not null default 'pending',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friend_requests_not_self check (from_user <> to_user)
);

create unique index friend_requests_one_pending_per_pair on public.friend_requests
  (least(from_user, to_user), greatest(from_user, to_user)) where status = 'pending';
create index friend_requests_incoming_idx on public.friend_requests (to_user) where status = 'pending';
create index friend_requests_outgoing_idx on public.friend_requests (from_user, created_at desc);
create trigger friend_requests_updated_at before update on public.friend_requests
  for each row execute function public.set_updated_at();

create table public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  level smallint not null default 1 check (level between 1 and 100),
  xp integer not null default 0 check (xp >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_a, user_b),
  constraint friendships_ordered check (user_a < user_b)
);

create index friendships_user_b_idx on public.friendships (user_b);
create trigger friendships_updated_at before update on public.friendships
  for each row execute function public.set_updated_at();

create table public.user_blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  constraint user_blocks_not_self check (blocker <> blocked)
);

create index user_blocks_blocked_idx on public.user_blocks (blocked);

-- ---------------------------------------------------------------------------
-- Rate limits (fixed window). Used by server endpoints with the service role.
-- ---------------------------------------------------------------------------

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

create or replace function public.hit_rate_limit(p_key text, p_window_seconds integer, p_max integer)
returns boolean -- true = allowed
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into n;
  -- Occasional cleanup of old windows (cheap, keeps the table small).
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return n <= p_max;
end
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security + grants (deny by default)
-- ---------------------------------------------------------------------------

alter table public.geo_cities enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.user_blocks enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.geo_cities, public.profiles, public.profile_private, public.friend_requests,
  public.friendships, public.user_blocks, public.rate_limits from anon, authenticated;

-- geo_cities: public read.
grant select on public.geo_cities to anon, authenticated;
create policy geo_cities_read on public.geo_cities for select to anon, authenticated using (true);

-- profiles: signed-in players see public profiles; owners edit a few columns.
grant select on public.profiles to authenticated;
grant update (username, country_code, city_id) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- profile_private: owner only.
grant select on public.profile_private to authenticated;
grant update (locale, goal, fitness_level, birth_year, units, timezone, notifications_enabled)
  on public.profile_private to authenticated;
create policy profile_private_read_own on public.profile_private for select to authenticated
  using (id = (select auth.uid()));
create policy profile_private_update_own on public.profile_private for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- friend_requests / friendships / blocks: read own rows, write only through functions below.
grant select on public.friend_requests, public.friendships, public.user_blocks to authenticated;
create policy friend_requests_read_own on public.friend_requests for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));
create policy friendships_read_own on public.friendships for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));
create policy user_blocks_read_own on public.user_blocks for select to authenticated
  using (blocker = (select auth.uid()));

-- rate_limits: no client access at all (RLS on, no policies, no grants).

-- ---------------------------------------------------------------------------
-- Functions callable by signed-in users
-- ---------------------------------------------------------------------------

create or replace function public.search_cities(p_country text, p_query text, p_limit integer default 20)
returns table (id bigint, name text, names jsonb, admin1_code text, population integer)
language sql
stable
set search_path = ''
as $$
  with q as (
    select lower(trim(coalesce(p_query, ''))) as text
  ), pattern as (
    select replace(replace(replace(q.text, '\', '\\'), '%', '\%'), '_', '\_') as escaped, q.text from q
  )
  select c.id, c.name, c.names, c.admin1_code, c.population
  from public.geo_cities c, pattern p
  where c.country_code = upper(p_country)
    and (p.text = '' or c.search_text like '%' || p.escaped || '%')
  order by (lower(c.ascii_name) like p.escaped || '%' or lower(c.name) like p.escaped || '%') desc,
           c.population desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

create or replace function public.complete_onboarding()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = me and country_code is not null) then
    raise exception 'country is required' using errcode = '23514';
  end if;
  update public.profile_private set onboarded_at = coalesce(onboarded_at, now()) where id = me;
end
$$;

create or replace function public.touch_presence(p_activity public.presence_activity default 'online')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  update public.profiles set last_seen_at = now(), activity = p_activity where id = auth.uid();
end
$$;

-- Result codes match the i18n keys in friends.* (see apps/web friends feature).
create or replace function public.send_friend_request(p_target uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  a uuid;
  b uuid;
  reverse_request uuid;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_target is null or not exists (select 1 from public.profiles where id = p_target) then
    return 'not_found';
  end if;
  if p_target = me then return 'self'; end if;

  a := least(me, p_target);
  b := greatest(me, p_target);

  if exists (select 1 from public.friendships where user_a = a and user_b = b) then
    return 'already_friends';
  end if;
  if exists (
    select 1 from public.user_blocks
    where (blocker = me and blocked = p_target) or (blocker = p_target and blocked = me)
  ) then
    return 'blocked';
  end if;

  -- They already asked me: accept instead of creating a second request.
  select id into reverse_request from public.friend_requests
  where from_user = p_target and to_user = me and status = 'pending';
  if reverse_request is not null then
    update public.friend_requests set status = 'accepted', responded_at = now() where id = reverse_request;
    insert into public.friendships (user_a, user_b) values (a, b) on conflict do nothing;
    return 'accepted';
  end if;

  if exists (select 1 from public.friend_requests where from_user = me and to_user = p_target and status = 'pending') then
    return 'already_requested';
  end if;

  if (select count(*) from public.friend_requests
      where from_user = me and created_at > now() - interval '1 day') >= 30 then
    return 'limit';
  end if;

  insert into public.friend_requests (from_user, to_user) values (me, p_target);
  return 'sent';
end
$$;

create or replace function public.send_friend_request_by_username(p_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
begin
  -- With search_path = '' a bare `=` would resolve to text equality (case-sensitive):
  -- name the citext operator explicitly.
  select id into target from public.profiles
  where username operator(extensions.=) ltrim(trim(coalesce(p_username, '')), '@')::extensions.citext;
  if target is null then return 'not_found'; end if;
  return public.send_friend_request(target);
end
$$;

create or replace function public.send_friend_request_by_code(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
begin
  select id into target from public.profiles
  where friend_code = upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
  if target is null then return 'not_found'; end if;
  return public.send_friend_request(target);
end
$$;

create or replace function public.respond_friend_request(p_request uuid, p_accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  req public.friend_requests;
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select * into req from public.friend_requests
  where id = p_request and to_user = me and status = 'pending'
  for update;
  if req.id is null then return 'not_found'; end if;

  if p_accept then
    update public.friend_requests set status = 'accepted', responded_at = now() where id = req.id;
    insert into public.friendships (user_a, user_b)
    values (least(req.from_user, me), greatest(req.from_user, me))
    on conflict do nothing;
    return 'accepted';
  end if;

  update public.friend_requests set status = 'declined', responded_at = now() where id = req.id;
  return 'declined';
end
$$;

create or replace function public.cancel_friend_request(p_request uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  update public.friend_requests set status = 'cancelled', responded_at = now()
  where id = p_request and from_user = auth.uid() and status = 'pending';
  return case when found then 'cancelled' else 'not_found' end;
end
$$;

create or replace function public.remove_friend(p_friend uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  delete from public.friendships where user_a = least(me, p_friend) and user_b = greatest(me, p_friend);
  return case when found then 'removed' else 'not_found' end;
end
$$;

create or replace function public.block_user(p_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_user = me then return 'self'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then return 'not_found'; end if;
  insert into public.user_blocks (blocker, blocked) values (me, p_user) on conflict do nothing;
  delete from public.friendships where user_a = least(me, p_user) and user_b = greatest(me, p_user);
  update public.friend_requests set status = 'cancelled', responded_at = now()
  where status = 'pending' and ((from_user = me and to_user = p_user) or (from_user = p_user and to_user = me));
  return 'blocked';
end
$$;

create or replace function public.unblock_user(p_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  delete from public.user_blocks where blocker = auth.uid() and blocked = p_user;
  return case when found then 'unblocked' else 'not_found' end;
end
$$;

-- Public card for invite pages (works before sign-in). Exposes only harmless fields.
create or replace function public.profile_by_friend_code(p_code text)
returns table (id uuid, username text, display_name text, avatar_url text, country_code text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_url, p.country_code::text
  from public.profiles p
  where p.friend_code = upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'))
$$;

-- Everything we store about the caller (spec §9: data export).
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'private', (select to_jsonb(pp) from public.profile_private pp where pp.id = auth.uid()),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'friend_id', case when f.user_a = auth.uid() then f.user_b else f.user_a end,
        'level', f.level, 'since', f.created_at))
      from public.friendships f where auth.uid() in (f.user_a, f.user_b)), '[]'::jsonb),
    'friend_requests', coalesce((
      select jsonb_agg(to_jsonb(r)) from public.friend_requests r
      where auth.uid() in (r.from_user, r.to_user)), '[]'::jsonb),
    'blocks', coalesce((
      select jsonb_agg(to_jsonb(b)) from public.user_blocks b where b.blocker = auth.uid()), '[]'::jsonb)
  )
  where auth.uid() is not null
$$;

-- Postgres grants EXECUTE to PUBLIC by default: lock every function down, then open what is needed.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.search_cities(text, text, integer) to anon, authenticated;
grant execute on function public.profile_by_friend_code(text) to anon, authenticated;
grant execute on function
  public.complete_onboarding(),
  public.touch_presence(public.presence_activity),
  public.send_friend_request(uuid),
  public.send_friend_request_by_username(text),
  public.send_friend_request_by_code(text),
  public.respond_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid),
  public.remove_friend(uuid),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.export_my_data()
to authenticated;

grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

-- Functions created later in `public` must not be callable by PUBLIC either.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
