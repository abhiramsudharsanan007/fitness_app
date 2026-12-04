-- Workout planner: the repeating week, one-off days and ticked exercises
-- (lib/plan.ts) on the profile. JSON keeps the schema small; the app cleans
-- every value (cleanPlan), and the size check stops a runaway client.
alter table public.profiles
  add column plan jsonb not null default '{}'::jsonb
  check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) < 60000);
