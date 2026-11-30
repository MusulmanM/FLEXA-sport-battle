-- 1. Profiles for every sign-in method we support.
--    * Telegram: our server creates the auth user with the admin API. Supabase Auth inserts the
--      row first and writes app_metadata.telegram_id in a follow-up UPDATE, so the trigger must
--      also run on UPDATE (an INSERT-only trigger never saw telegram_id).
--    * Google (Supabase OAuth provider): app_metadata.provider = 'google'; no Telegram id.
--      Telegram can be linked later (bot features need it).
--    Profiles are created exactly once; a telegram_id arriving later is attached if free.
alter table public.profile_private alter column telegram_id drop not null;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tg_id bigint := nullif(new.raw_app_meta_data ->> 'telegram_id', '')::bigint;
  provider text := new.raw_app_meta_data ->> 'provider';
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  avatar text := coalesce(meta ->> 'avatar_url', meta ->> 'picture');
begin
  if exists (select 1 from public.profiles where id = new.id) then
    if tg_id is not null then
      update public.profile_private set telegram_id = tg_id
      where id = new.id and telegram_id is null
        and not exists (select 1 from public.profile_private where telegram_id = tg_id);
    end if;
    return new;
  end if;

  -- Telegram users get their profile once telegram_id is known; Google users right away.
  if tg_id is null and provider is distinct from 'google' then
    return new;
  end if;

  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name', ''), 64),
    case when avatar ~ '^https://' then avatar end
  );

  insert into public.profile_private (id, telegram_id, telegram_username, locale)
  values (
    new.id,
    tg_id,
    meta ->> 'telegram_username',
    coalesce(nullif(meta ->> 'locale', ''), 'uz')
  );

  return new;
end
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of raw_app_meta_data on auth.users
  for each row execute function public.handle_new_auth_user();

-- 2. City search: a match at the start of ANY known name (e.g. "Toshkent" for Tashkent) ranks
--    first, then bigger cities. Previously only the GeoNames name/ASCII name counted.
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
  order by (' ' || c.search_text) like ('% ' || p.escaped || '%') desc,
           c.population desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
