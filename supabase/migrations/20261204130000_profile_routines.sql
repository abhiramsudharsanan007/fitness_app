-- Saved workout routines ("Push day"): a name and exercises with planned
-- sets. Kept on the profile row like favourites, so they sync the same way.
-- The app caps them at 30 routines of 20 exercises; the check stops a
-- runaway client from filling the row.
alter table public.profiles
  add column routines jsonb not null default '[]'::jsonb
  check (jsonb_typeof(routines) = 'array' and pg_column_size(routines) < 200000);
