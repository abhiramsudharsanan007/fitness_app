// Turning Health Connect records into Zenith's day logs. Plain functions with
// no native code, so they run in unit tests and the shapes stay easy to check.
//
// Health Connect keeps every app's records side by side: a phone and a watch
// can both write a night's sleep. Steps and water are read as Health
// Connect's own daily totals, which already drop those duplicates; sleep and
// exercise come as sessions, so here each day takes the app with the most
// rather than adding the apps together.
import { addDays, dateKey, fromKey } from "./date";
import type { DayLog, WeightEntry } from "./store";

export const HEALTH_CONNECT = "Health Connect";

/** The parts of a Health Connect session record we use. */
export interface Session {
  startTime: string;
  endTime: string;
  /** Sleep stages; awake and out-of-bed time doesn't count as sleep. */
  stages?: { startTime: string; endTime: string; stage: number }[];
  metadata?: { dataOrigin?: string };
}

/** Sleep stage types that aren't sleep (Health Connect's SleepStageType). */
const NOT_ASLEEP = new Set([1 /* AWAKE */, 3 /* OUT_OF_BED */]);

const ms = (a: string, b: string) => Math.max(0, new Date(b).getTime() - new Date(a).getTime());
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const quarter = (hours: number) => Math.round(hours * 4) / 4;

/** How often the whole month is read again, for data other apps write late. */
export const FULL_READ_MS = 24 * 3_600_000;

/**
 * Which days to read. The last 30 when nothing has been read yet, when the last
 * full read is a day old, or when asked (Update now): Samsung Health and others
 * often add older days to Health Connect later, so reading only since the last
 * sync would miss them. Otherwise from 3 days back, or from the day before the
 * last sync if that is earlier.
 */
export function syncDays(syncedAt: number | null | undefined, now = new Date(), fullAt?: number | null, full = false): string[] {
  const whole = full || !syncedAt || !fullAt || now.getTime() - fullAt >= FULL_READ_MS;
  const first = whole ? 29 : Math.min(29, Math.max(2, Math.ceil((now.getTime() - syncedAt) / 86_400_000)));
  return Array.from({ length: first + 1 }, (_, i) => dateKey(addDays(now, i - first)));
}

/** Local midnight to midnight for a day key, as Health Connect's ISO times. */
export function dayRange(key: string) {
  const start = fromKey(key);
  return { startTime: start.toISOString(), endTime: addDays(start, 1).toISOString() };
}

/**
 * Sleep per day, filed under the day you woke up (as typed-in sleep is).
 * Bed and wake times come from that day's longest session.
 */
export function sleepByDay(sessions: Session[]) {
  const perOrigin = new Map<string, Map<string, { hours: number; longest: Session; longestMs: number }>>();
  for (const s of sessions) {
    let asleep = ms(s.startTime, s.endTime);
    for (const st of s.stages ?? []) if (NOT_ASLEEP.has(st.stage)) asleep -= ms(st.startTime, st.endTime);
    if (asleep <= 0) continue;
    const day = dateKey(new Date(s.endTime));
    const origin = s.metadata?.dataOrigin ?? "";
    const days = perOrigin.get(origin) ?? new Map();
    perOrigin.set(origin, days);
    const cur = days.get(day);
    const length = ms(s.startTime, s.endTime);
    if (!cur) days.set(day, { hours: asleep / 3_600_000, longest: s, longestMs: length });
    else {
      cur.hours += asleep / 3_600_000;
      if (length > cur.longestMs) Object.assign(cur, { longest: s, longestMs: length });
    }
  }
  const out: Record<string, { sleepHours: number; bedTime: string; wakeTime: string }> = {};
  for (const days of perOrigin.values()) {
    for (const [day, v] of days) {
      const hours = Math.min(24, quarter(v.hours));
      if (hours > (out[day]?.sleepHours ?? 0)) {
        out[day] = { sleepHours: hours, bedTime: clock(v.longest.startTime), wakeTime: clock(v.longest.endTime) };
      }
    }
  }
  return out;
}

/** Workout minutes per day (by start time), from the app that recorded the most. */
export function exerciseByDay(sessions: Session[]) {
  const perOrigin = new Map<string, Record<string, number>>();
  for (const s of sessions) {
    const origin = s.metadata?.dataOrigin ?? "";
    const days = perOrigin.get(origin) ?? {};
    perOrigin.set(origin, days);
    const day = dateKey(new Date(s.startTime));
    days[day] = (days[day] ?? 0) + ms(s.startTime, s.endTime) / 60_000;
  }
  const out: Record<string, number> = {};
  for (const days of perOrigin.values())
    for (const [day, min] of Object.entries(days)) out[day] = Math.max(out[day] ?? 0, Math.min(24 * 60, Math.round(min)));
  return out;
}

/** The last weigh-in of each day, in kg to one decimal. */
export function weightsByDay(records: { time: string; weight: { inKilograms: number } }[]): WeightEntry[] {
  const latest = new Map<string, { at: number; kg: number }>();
  for (const r of records) {
    const kg = r.weight?.inKilograms;
    if (!kg || kg < 20 || kg > 400) continue;
    const at = new Date(r.time).getTime();
    const day = dateKey(new Date(r.time));
    if ((latest.get(day)?.at ?? -1) < at) latest.set(day, { at, kg: Math.round(kg * 10) / 10 });
  }
  return [...latest.entries()].map(([date, v]) => ({ date, kg: v.kg })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Everything read for a sync, combined into the shape importData takes. Empty values are left out. */
export function buildDays(parts: {
  steps: Record<string, number>;
  waterMl: Record<string, number>;
  sleep: ReturnType<typeof sleepByDay>;
  exercise: Record<string, number>;
}) {
  const days: Record<string, DayLog> = {};
  const put = (day: string, patch: DayLog) => (days[day] = { ...days[day], ...patch });
  for (const [d, n] of Object.entries(parts.steps)) if (n > 0) put(d, { steps: Math.round(n) });
  for (const [d, n] of Object.entries(parts.waterMl)) if (n > 0) put(d, { waterMl: Math.round(n / 50) * 50 });
  for (const [d, s] of Object.entries(parts.sleep)) put(d, s);
  for (const [d, n] of Object.entries(parts.exercise)) if (n > 0) put(d, { activeMinutes: n });
  return days;
}
