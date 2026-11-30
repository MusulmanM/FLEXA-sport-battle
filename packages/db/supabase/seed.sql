-- LOCAL DEVELOPMENT ONLY (applied by `supabase db reset` on a local stack).
-- Production data comes from scripts/import-geonames.ts. No fake users here.
insert into public.geo_cities (id, country_code, admin1_code, name, ascii_name, search_text, latitude, longitude, population, timezone)
values
  (1512569, 'UZ', '13', 'Tashkent', 'Tashkent', 'tashkent toshkent тошкент ташкент', 41.26465, 69.21627, 2571668, 'Asia/Tashkent'),
  (1216265, 'UZ', '10', 'Samarkand', 'Samarkand', 'samarkand samarqand самарқанд самарканд', 39.65417, 66.95972, 530000, 'Asia/Samarkand'),
  (1217662, 'UZ', '02', 'Bukhara', 'Bukhara', 'bukhara buxoro бухоро бухара', 39.77472, 64.42861, 280000, 'Asia/Samarkand'),
  (1513157, 'UZ', '06', 'Namangan', 'Namangan', 'namangan наманган', 40.9983, 71.67257, 626120, 'Asia/Tashkent'),
  (1514588, 'UZ', '01', 'Andijan', 'Andijan', 'andijan andijon андижон андижан', 40.78206, 72.34424, 441700, 'Asia/Tashkent')
on conflict (id) do nothing;
