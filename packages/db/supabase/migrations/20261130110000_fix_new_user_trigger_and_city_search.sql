-- 1. Supabase Auth's admin "create user" inserts the row first and writes app_metadata in a
--    follow-up UPDATE, so an INSERT-only trigger never sees telegram_id. Create the profile on
--    INSERT or on the first UPDATE that carries telegram_id; never twice.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tg_id bigint := nullif(new.raw_app_meta_data ->> 'telegram_id', '')::bigint;
begin
  if tg_id is null or exists (select 1 from public.profiles where id = new.id) then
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
