-- A one-tap daily mood (1 = rough … 5 = great) and the times someone went
-- to bed and woke up ("23:15", "06:45"), for a sleep-consistency view.
alter table public.day_logs
  add column mood smallint check (mood between 1 and 5),
  add column bed_time text check (bed_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column wake_time text check (wake_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
