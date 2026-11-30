-- Tests for 20261130090000_foundation.sql. Run with scripts/test-migrations.sh.
-- Each block switches to an API role the same way PostgREST does (role + JWT sub claim).

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if;
end $$;

-- Runs `sql` and asserts it fails with the given SQLSTATE.
create function tests.fails(sql text, expected_state text, msg text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'ASSERTION FAILED: % (statement succeeded)', msg;
exception when others then
  if sqlstate <> expected_state then
    raise exception 'ASSERTION FAILED: % (expected %, got %: %)', msg, expected_state, sqlstate, sqlerrm;
  end if;
end $$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres)
-- ---------------------------------------------------------------------------

insert into public.geo_cities (id, country_code, admin1_code, name, ascii_name, search_text, latitude, longitude, population)
values
  (1512569, 'UZ', '13', 'Tashkent', 'Tashkent', 'tashkent tashkent toshkent тошкент ташкент', 41.26, 69.21, 2571668),
  (1216265, 'UZ', '10', 'Samarkand', 'Samarkand', 'samarkand samarkand samarqand самарқанд самарканд', 39.65, 66.97, 530000),
  (1526384, 'KZ', '02', 'Almaty', 'Almaty', 'almaty almaty алматы', 43.25, 76.95, 2000900);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'tg1@test.invalid', '{"telegram_id": 1001}',
   '{"display_name": "Aziz", "avatar_url": "https://t.me/i/userpic/1.jpg", "locale": "uz", "telegram_username": "aziz_tg"}'),
  ('22222222-2222-2222-2222-222222222222', 'tg2@test.invalid', '{"telegram_id": 1002}',
   '{"display_name": "Bek", "avatar_url": "http://insecure.example/x.jpg", "locale": "ru"}'),
  ('33333333-3333-3333-3333-333333333333', 'tg3@test.invalid', '{"telegram_id": 1003}',
   '{"display_name": "Cyrus"}'),
  ('44444444-4444-4444-4444-444444444444', 'other@test.invalid', '{}', '{}');

select tests.ok((select count(*) from public.profiles) = 3, 'a profile is created for each Telegram user only');
select tests.ok((select telegram_id from public.profile_private where id = '11111111-1111-1111-1111-111111111111') = 1001, 'telegram_id stored privately');
select tests.ok((select locale from public.profile_private where id = '22222222-2222-2222-2222-222222222222') = 'ru', 'locale copied from metadata');
select tests.ok((select avatar_url from public.profiles where id = '22222222-2222-2222-2222-222222222222') is null, 'non-https avatar is dropped');
select tests.ok((select bool_and(friend_code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$') from public.profiles), 'friend codes use the safe alphabet');

-- ---------------------------------------------------------------------------
-- Aziz (authenticated)
-- ---------------------------------------------------------------------------
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

select tests.ok((select count(*) from public.profiles) = 3, 'signed-in users see public profiles');
select tests.ok((select count(*) from public.profile_private) = 1, 'only own private profile is visible');

update public.profiles set username = 'aziz' where id = '11111111-1111-1111-1111-111111111111';
select tests.ok((select username::text from public.profiles where id = auth.uid()) = 'aziz', 'can set own username');

update public.profiles set username = 'hacked' where id = '22222222-2222-2222-2222-222222222222';
select tests.ok((select username from public.profiles where id = '22222222-2222-2222-2222-222222222222') is null, 'cannot edit another profile');

select tests.fails($$update public.profiles set username = 'ab' where id = auth.uid()$$, '23514', 'short username rejected');
select tests.fails($$update public.profiles set username = 'Admin' where id = auth.uid()$$, '23514', 'reserved username rejected');
select tests.fails($$update public.profiles set username = '1234' where id = auth.uid()$$, '23514', 'digits-only username rejected');
select tests.fails($$update public.profiles set friend_code = 'AAAAAAAA' where id = auth.uid()$$, '42501', 'friend_code is not client-writable');
select tests.fails($$update public.profiles set last_seen_at = now() where id = auth.uid()$$, '42501', 'presence only via touch_presence');
select tests.fails($$update public.profile_private set telegram_id = 1 where id = auth.uid()$$, '42501', 'telegram_id is not client-writable');
select tests.fails($$update public.profile_private set onboarded_at = now() where id = auth.uid()$$, '42501', 'onboarded_at only via complete_onboarding');

select tests.fails($$select public.complete_onboarding()$$, '23514', 'onboarding requires a country');
select tests.fails($$update public.profiles set country_code = 'UZ', city_id = 1526384 where id = auth.uid()$$, '23514', 'city must belong to country');
update public.profiles set country_code = 'UZ', city_id = 1512569 where id = auth.uid();
select public.complete_onboarding();
select tests.ok((select onboarded_at is not null from public.profile_private where id = auth.uid()), 'onboarding completed');

select tests.fails($$update public.profile_private set birth_year = 2015 where id = auth.uid()$$, '23514', 'under-13 rejected');
update public.profile_private set birth_year = 2000, goal = 'get_stronger', fitness_level = 'beginner' where id = auth.uid();

select tests.ok((select id from public.search_cities('uz', 'tosh') limit 1) = 1512569, 'search by Uzbek spelling');
select tests.ok((select id from public.search_cities('UZ', 'самарк') limit 1) = 1216265, 'search by Cyrillic spelling');
select tests.ok((select count(*) from public.search_cities('UZ', '')) = 2, 'empty query lists the country');
select tests.ok((select count(*) from public.search_cities('UZ', '%')) = 0, 'LIKE wildcards are escaped');

select public.touch_presence('training');
select tests.ok((select activity = 'training' and last_seen_at > now() - interval '1 minute' from public.profiles where id = auth.uid()), 'presence updated');

select tests.fails($$insert into public.friendships (user_a, user_b) values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$, '42501', 'friendships are not directly writable');
select tests.fails($$insert into public.friend_requests (from_user, to_user) values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$, '42501', 'friend requests are not directly writable');
select tests.fails($$select public.hit_rate_limit('x', 60, 1)$$, '42501', 'rate limiter is server-only');
select tests.fails($$select * from public.rate_limits$$, '42501', 'rate_limits table is server-only');

select tests.ok(public.send_friend_request('11111111-1111-1111-1111-111111111111') = 'self', 'cannot befriend yourself');
select tests.ok(public.send_friend_request('99999999-9999-9999-9999-999999999999') = 'not_found', 'unknown user');
commit;

-- Bek sets a username so he can be found.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
update public.profiles set username = 'Bek_01' where id = auth.uid();
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select tests.ok(public.send_friend_request_by_username('@BEK_01') = 'sent', 'request by username (case-insensitive)');
select tests.ok(public.send_friend_request_by_username('bek_01') = 'already_requested', 'no duplicate requests');
select tests.ok(public.send_friend_request_by_username('nobody') = 'not_found', 'unknown username');
commit;

-- Bek accepts.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select tests.ok((select count(*) from public.friend_requests where to_user = auth.uid() and status = 'pending') = 1, 'incoming request visible');
select tests.ok(public.respond_friend_request((select id from public.friend_requests where to_user = auth.uid() and status = 'pending'), true) = 'accepted', 'accept request');
select tests.ok((select count(*) from public.friendships) = 1, 'friendship visible to member');
select tests.ok(public.send_friend_request('11111111-1111-1111-1111-111111111111') = 'already_friends', 'already friends');
commit;

-- Cyrus cannot see their friendship; sends a request by friend code; Aziz blocks him.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select tests.ok((select count(*) from public.friendships) = 0, 'friendships of others are hidden');
select tests.ok((select count(*) from public.friend_requests) = 0, 'requests of others are hidden');
select tests.ok(public.send_friend_request_by_code(lower((select friend_code from public.profiles where id = '11111111-1111-1111-1111-111111111111'))) = 'sent', 'request by friend code');
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select tests.ok(public.block_user('33333333-3333-3333-3333-333333333333') = 'blocked', 'block user');
select tests.ok((select count(*) from public.friend_requests where from_user = '33333333-3333-3333-3333-333333333333' and status = 'pending') = 0, 'blocking cancels pending requests');
select tests.ok((public.export_my_data() -> 'friends' ->> 0) is not null, 'export contains friends');
select tests.ok((public.export_my_data() -> 'private' ->> 'telegram_id') = '1001', 'export contains private data');
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select tests.ok(public.send_friend_request('11111111-1111-1111-1111-111111111111') = 'blocked', 'blocked users cannot send requests');
commit;

-- Anonymous visitors.
select friend_code as aziz_code from public.profiles where id = '11111111-1111-1111-1111-111111111111' \gset
begin;
set local role anon;
select tests.fails($$select * from public.profiles$$, '42501', 'anon cannot list profiles');
select tests.fails($$select public.send_friend_request('11111111-1111-1111-1111-111111111111')$$, '42501', 'anon cannot call friend functions');
select tests.ok((select count(*) from public.search_cities('UZ', 'tash')) = 1, 'anon can search cities');
select tests.ok((select display_name from public.profile_by_friend_code(:'aziz_code')) = 'Aziz', 'invite card works before sign-in');
commit;

-- Server (service role) rate limiting.
begin;
set local role service_role;
select tests.ok(public.hit_rate_limit('test:ip', 60, 2), 'rate limit hit 1');
select tests.ok(public.hit_rate_limit('test:ip', 60, 2), 'rate limit hit 2');
select tests.ok(not public.hit_rate_limit('test:ip', 60, 2), 'rate limit blocks hit 3');
commit;

-- Account deletion cascades everything.
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select tests.ok(not exists (select 1 from public.profiles where id = '11111111-1111-1111-1111-111111111111'), 'profile deleted');
select tests.ok(not exists (select 1 from public.friendships), 'friendships deleted');
select tests.ok(not exists (select 1 from public.user_blocks), 'blocks deleted');

-- The server (service role) can do what sign-in, the bot, account deletion and imports need.
begin;
set local role service_role;
insert into public.geo_cities (id, country_code, name, ascii_name, search_text, latitude, longitude)
values (1, 'UZ', 'Test', 'Test', 'test', 0, 0) on conflict (id) do update set name = excluded.name;
select tests.ok((select count(*) from public.profile_private) >= 1, 'service role reads private profiles');
update public.profiles set display_name = display_name where id = '22222222-2222-2222-2222-222222222222';
select tests.ok((select count(*) from public.profile_by_friend_code('XXXXXXXX')) = 0, 'service role can call the invite card');
rollback;

-- Supabase Auth's admin API inserts the user first and sets app_metadata in a second statement.
insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555', 'tg5@test.invalid');
select tests.ok(not exists (select 1 from public.profiles where id = '55555555-5555-5555-5555-555555555555'), 'no profile without telegram_id');
update auth.users set raw_app_meta_data = '{"provider":"email","telegram_id":1005}', raw_user_meta_data = '{"display_name":"Late"}'
where id = '55555555-5555-5555-5555-555555555555';
select tests.ok((select display_name from public.profiles where id = '55555555-5555-5555-5555-555555555555') = 'Late', 'profile created when telegram_id arrives by update');
update auth.users set raw_app_meta_data = '{"provider":"email","telegram_id":1005,"x":1}' where id = '55555555-5555-5555-5555-555555555555';
select tests.ok((select count(*) from public.profile_private where telegram_id = 1005) = 1, 'later metadata updates do not duplicate the profile');

-- A known alternate name at word start beats smaller places whose own name starts with the query.
insert into public.geo_cities (id, country_code, name, ascii_name, search_text, latitude, longitude, population)
values (9001, 'UZ', 'Toshbuloq', 'Toshbuloq', 'toshbuloq', 0, 0, 20000);
select tests.ok((select id from public.search_cities('UZ', 'tosh') limit 1) = 1512569, 'Tashkent ranks first for "tosh"');

-- Google sign-in (Supabase OAuth provider): profile without a Telegram id.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('66666666-6666-6666-6666-666666666666', 'g@test.invalid', '{"provider":"google","providers":["google"]}',
   '{"full_name":"Gulnora G","avatar_url":"https://lh3.googleusercontent.com/a/x"}');
select tests.ok((select display_name from public.profiles where id = '66666666-6666-6666-6666-666666666666') = 'Gulnora G', 'Google user gets a profile with the Google name');
select tests.ok((select telegram_id is null from public.profile_private where id = '66666666-6666-6666-6666-666666666666'), 'Google user has no Telegram id');
-- Plain email sign-ups (not offered by the app) get no profile.
insert into auth.users (id, email, raw_app_meta_data) values ('77777777-7777-7777-7777-777777777777', 'e@test.invalid', '{"provider":"email"}');
select tests.ok(not exists (select 1 from public.profiles where id = '77777777-7777-7777-7777-777777777777'), 'email-only sign-ups get no profile');
-- A Telegram id that arrives later is attached once.
update auth.users set raw_app_meta_data = '{"provider":"google","telegram_id":1006}' where id = '66666666-6666-6666-6666-666666666666';
select tests.ok((select telegram_id from public.profile_private where id = '66666666-6666-6666-6666-666666666666') = 1006, 'Telegram id linked to the Google profile');
