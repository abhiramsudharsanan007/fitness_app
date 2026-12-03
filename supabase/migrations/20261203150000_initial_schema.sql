-- Fitness app: initial schema.
-- Every table belongs to one user (auth.users) and row-level security makes
-- sure a signed-in user can only ever read or change their own rows, even
-- though the app talks to the database directly with the public key.

-- Keeps updated_at current on every change (used to sync newest-wins).
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── Profile: one row per user ───────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  sex text not null default 'male' check (sex in ('male', 'female')),
  age int not null default 0 check (age between 0 and 120),
  height_cm numeric(5, 1) not null default 0 check (height_cm between 0 and 260),
  weight_kg numeric(5, 1) not null default 0 check (weight_kg between 0 and 400),
  goal_weight_kg numeric(5, 1) not null default 0 check (goal_weight_kg between 0 and 400),
  goal_days int not null default 90 check (goal_days between 0 and 3650),
  activity_level numeric(4, 3) not null default 1.55 check (activity_level between 1 and 2.5),
  onboarded boolean not null default false,
  targets jsonb not null default '{}'::jsonb,
  food_prefs jsonb,
  favorites text[] not null default '{}',
  settings jsonb not null default '{}'::jsonb,
  weekly_review jsonb,
  updated_at timestamptz not null default now()
);

-- ── Meals ───────────────────────────────────────────────────
create table public.meals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) <= 40),
  date date not null,
  time text not null default '' check (char_length(time) <= 5),
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (char_length(name) <= 200),
  items jsonb not null default '[]'::jsonb,
  kcal int not null default 0 check (kcal between 0 and 20000),
  protein numeric(7, 1) not null default 0 check (protein >= 0),
  carbs numeric(7, 1) not null default 0 check (carbs >= 0),
  fat numeric(7, 1) not null default 0 check (fat >= 0),
  fiber numeric(7, 1) check (fiber >= 0),
  source text check (source in ('ai', 'photo', 'barcode', 'search', 'manual', 'suggestion')),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index meals_user_date on public.meals (user_id, date);

-- ── Daily numbers: steps, water, sleep, activity ────────────
create table public.day_logs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  steps int check (steps between 0 and 200000),
  water_ml int check (water_ml between 0 and 20000),
  sleep_hours numeric(4, 2) check (sleep_hours between 0 and 24),
  active_minutes int check (active_minutes between 0 and 1440),
  -- Which app each value came from, e.g. {"steps": "Samsung Health"}.
  sources jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- ── Weigh-ins: one per day ──────────────────────────────────
create table public.weights (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  kg numeric(5, 1) not null check (kg between 20 and 400),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- ── Workouts ────────────────────────────────────────────────
create table public.workouts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) <= 40),
  date date not null,
  started_at timestamptz not null,
  duration_sec int not null default 0 check (duration_sec between 0 and 86400),
  volume numeric(10, 1) not null default 0 check (volume >= 0),
  exercises jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index workouts_user_date on public.workouts (user_id, date);

-- ── updated_at triggers ─────────────────────────────────────
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger meals_touch before update on public.meals for each row execute function public.touch_updated_at();
create trigger day_logs_touch before update on public.day_logs for each row execute function public.touch_updated_at();
create trigger weights_touch before update on public.weights for each row execute function public.touch_updated_at();
create trigger workouts_touch before update on public.workouts for each row execute function public.touch_updated_at();

-- ── Row-level security: your rows only ──────────────────────
alter table public.profiles enable row level security;
alter table public.meals enable row level security;
alter table public.day_logs enable row level security;
alter table public.weights enable row level security;
alter table public.workouts enable row level security;

-- (select auth.uid()) is evaluated once per query, not once per row.
create policy "Own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Own meals" on public.meals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own day logs" on public.day_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own weights" on public.weights for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own workouts" on public.workouts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Signed-out visitors get nothing at all.
revoke all on public.profiles, public.meals, public.day_logs, public.weights, public.workouts from anon;
