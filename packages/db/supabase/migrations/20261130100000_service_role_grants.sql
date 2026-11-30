-- New Supabase projects no longer grant table or function privileges to the API roles by default
-- (objects created by `postgres` in `public` only get TRUNCATE/REFERENCES/TRIGGER/MAINTAIN).
-- The service role (server-only secret key) bypasses RLS but still needs grants. It is used for
-- sign-in provisioning, the Telegram bot, account deletion and data imports.

grant select, insert, update, delete on all tables in schema public to service_role;

grant execute on function
  public.profile_by_friend_code(text),
  public.search_cities(text, text, integer)
to service_role;

-- Tables created by later migrations get the same access.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
