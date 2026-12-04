-- Health hub: extra daily readings (blood pressure, resting heart rate,
-- glucose, SpO2, medicines taken, soreness, stress, caffeine, alcohol, a
-- note) on each day's row, and profile-level health data (medicine list,
-- Medical ID, fasting) on the profile. JSON keeps the schema small; the app
-- validates every value (lib/sync-rows.ts), and the size checks stop a
-- runaway client from filling a row.
alter table public.day_logs
  add column extra jsonb not null default '{}'::jsonb
  check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) < 8000);

alter table public.profiles
  add column health jsonb not null default '{}'::jsonb
  check (jsonb_typeof(health) = 'object' and pg_column_size(health) < 50000);
