// Converting between the app's saved data and the database rows
// (supabase/migrations), and the three-way merge used by sync. No network
// here, so it is easy to test (tests/sync.test.ts).
import type { Targets } from "./health";
import { cleanExtra, cleanHealth, HealthProfile } from "./health-hub";
import { cleanPlan, TrainingPlan } from "./plan";
import type { FoodPrefs } from "./meals";
import type { DayLog, DaySources, FoodEntry, Profile, Routine, Settings, WeeklyReview, WeightEntry, Workout } from "./store";

export type TableName = "profiles" | "meals" | "day_logs" | "weights" | "workouts";
export const TABLES: TableName[] = ["profiles", "meals", "day_logs", "weights", "workouts"];
/** Primary key columns besides user_id, used to address one row. */
export const KEY_COLUMN: Record<TableName, string> = { profiles: "id", meals: "id", day_logs: "date", weights: "date", workouts: "id" };

export type Row = Record<string, unknown>;
export type Rows = Record<TableName, Map<string, Row>>;

/** The parts of the app's data that are synced. Chat and the workout in progress stay on the device. */
export interface Synced {
  profile: Profile;
  onboarded: boolean;
  targets: Targets;
  foodPrefs: FoodPrefs | null;
  favorites: string[];
  routines: Routine[];
  settings: Settings;
  weeklyReview: WeeklyReview | null;
  health: HealthProfile;
  plan: TrainingPlan;
  meals: FoodEntry[];
  days: Record<string, DayLog>;
  daySources: Record<string, DaySources>;
  weights: WeightEntry[];
  workouts: Workout[];
}

export const SYNCED_KEYS: (keyof Synced)[] = [
  "profile", "onboarded", "targets", "foodPrefs", "favorites", "routines", "settings", "weeklyReview", "health", "plan", "meals", "days", "daySources", "weights", "workouts",
];

const MEALS = ["breakfast", "lunch", "dinner", "snack"];
const SOURCES = ["ai", "photo", "barcode", "search", "manual", "suggestion"];

const clamp = (n: unknown, min: number, max: number) => Math.min(max, Math.max(min, Number(n) || 0));
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const opt = <T>(v: T | null | undefined) => (v === null || v === undefined ? undefined : v);
const isTime = (t: unknown): t is string => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);

/**
 * The database rows for this data. Values are rounded and clamped to what
 * the database accepts, so one odd value can't block a whole upload.
 */
export function toRows(s: Synced, userId: string): Rows {
  const rows: Rows = { profiles: new Map(), meals: new Map(), day_logs: new Map(), weights: new Map(), workouts: new Map() };
  const p = s.profile;
  rows.profiles.set(userId, {
    id: userId,
    name: (p.name ?? "").slice(0, 80),
    sex: p.sex === "female" ? "female" : "male",
    age: Math.round(clamp(p.age, 0, 120)),
    height_cm: r1(clamp(p.height, 0, 260)),
    weight_kg: r1(clamp(p.weight, 0, 400)),
    goal_weight_kg: r1(clamp(p.goalWeight, 0, 400)),
    goal_days: Math.round(clamp(p.goalDays, 0, 3650)),
    activity_level: Math.round(clamp(p.activityLevel, 1, 2.5) * 1000) / 1000,
    onboarded: !!s.onboarded,
    targets: s.targets ?? {},
    food_prefs: s.foodPrefs ?? null,
    favorites: s.favorites ?? [],
    routines: (s.routines ?? []).slice(0, 30),
    settings: s.settings ?? {},
    weekly_review: s.weeklyReview ?? null,
    health: cleanHealth(s.health),
    plan: cleanPlan(s.plan),
  });

  for (const m of s.meals) {
    if (!m.id || !isDate(m.date)) continue;
    rows.meals.set(m.id.slice(0, 40), {
      user_id: userId,
      id: m.id.slice(0, 40),
      date: m.date,
      time: (m.time ?? "").slice(0, 5),
      meal: MEALS.includes(m.meal) ? m.meal : "snack",
      name: (m.name || "Meal").slice(0, 200),
      items: m.items ?? [],
      kcal: Math.round(clamp(m.kcal, 0, 20000)),
      protein: r1(clamp(m.protein, 0, 99999)),
      carbs: r1(clamp(m.carbs, 0, 99999)),
      fat: r1(clamp(m.fat, 0, 99999)),
      fiber: m.fiber === undefined || m.fiber === null ? null : r1(clamp(m.fiber, 0, 99999)),
      source: m.source && SOURCES.includes(m.source) ? m.source : null,
    });
  }

  for (const date of new Set([...Object.keys(s.days), ...Object.keys(s.daySources)])) {
    if (!isDate(date)) continue;
    const d = s.days[date] ?? {};
    const num = (v: number | undefined, max: number, round: (n: number) => number) => (v === undefined || v === null ? null : round(clamp(v, 0, max)));
    rows.day_logs.set(date, {
      user_id: userId,
      date,
      steps: num(d.steps, 200000, Math.round),
      water_ml: num(d.waterMl, 20000, Math.round),
      sleep_hours: num(d.sleepHours, 24, r2),
      active_minutes: num(d.activeMinutes, 1440, Math.round),
      mood: d.mood ? Math.round(clamp(d.mood, 1, 5)) : null,
      bed_time: isTime(d.bedTime) ? d.bedTime : null,
      wake_time: isTime(d.wakeTime) ? d.wakeTime : null,
      extra: cleanExtra(d as Record<string, unknown>),
      sources: s.daySources[date] ?? {},
    });
  }

  for (const w of s.weights) {
    // The database only takes believable weights; others stay on the device.
    if (!isDate(w.date) || !(w.kg >= 20 && w.kg <= 400)) continue;
    rows.weights.set(w.date, { user_id: userId, date: w.date, kg: r1(w.kg) });
  }

  for (const w of s.workouts) {
    if (!w.id || !isDate(w.date)) continue;
    rows.workouts.set(w.id.slice(0, 40), {
      user_id: userId,
      id: w.id.slice(0, 40),
      date: w.date,
      started_at: new Date(Number(w.startedAt) || Date.parse(w.date)).toISOString(),
      duration_sec: Math.round(clamp(w.durationSec, 0, 86400)),
      volume: r1(clamp(w.volume, 0, 1e8)),
      exercises: w.exercises ?? [],
    });
  }
  return rows;
}

/** The app's data from database rows. Profile fields are left out when there is no profile row. */
export function fromRows(rows: Rows): Partial<Synced> {
  const out: Partial<Synced> = {};
  const p = [...rows.profiles.values()][0];
  if (p) {
    out.profile = {
      name: String(p.name ?? ""),
      sex: p.sex === "female" ? "female" : "male",
      age: Number(p.age) || 0,
      height: Number(p.height_cm) || 0,
      weight: Number(p.weight_kg) || 0,
      goalWeight: Number(p.goal_weight_kg) || 0,
      goalDays: Number(p.goal_days) || 0,
      activityLevel: Number(p.activity_level) || 1.55,
    };
    out.onboarded = !!p.onboarded;
    out.targets = p.targets as Targets;
    out.foodPrefs = (p.food_prefs as FoodPrefs | null) ?? null;
    out.favorites = (p.favorites as string[]) ?? [];
    out.routines = Array.isArray(p.routines) ? (p.routines as Routine[]) : [];
    out.settings = p.settings as Settings;
    out.weeklyReview = (p.weekly_review as WeeklyReview | null) ?? null;
    out.health = cleanHealth(p.health);
    out.plan = cleanPlan(p.plan);
  }

  out.meals = [...rows.meals.values()]
    .map(
      (m): FoodEntry => ({
        id: String(m.id),
        date: String(m.date),
        time: String(m.time ?? ""),
        meal: m.meal as FoodEntry["meal"],
        name: String(m.name),
        items: (m.items as FoodEntry["items"]) ?? [],
        kcal: Number(m.kcal) || 0,
        protein: Number(m.protein) || 0,
        carbs: Number(m.carbs) || 0,
        fat: Number(m.fat) || 0,
        fiber: opt(m.fiber as number | null) === undefined ? undefined : Number(m.fiber),
        source: opt(m.source as FoodEntry["source"] | null),
      }),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  out.days = {};
  out.daySources = {};
  for (const d of rows.day_logs.values()) {
    const date = String(d.date);
    const log: DayLog = {};
    if (d.steps !== null && d.steps !== undefined) log.steps = Number(d.steps);
    if (d.water_ml !== null && d.water_ml !== undefined) log.waterMl = Number(d.water_ml);
    if (d.sleep_hours !== null && d.sleep_hours !== undefined) log.sleepHours = Number(d.sleep_hours);
    if (d.active_minutes !== null && d.active_minutes !== undefined) log.activeMinutes = Number(d.active_minutes);
    if (d.mood !== null && d.mood !== undefined) log.mood = Number(d.mood);
    if (isTime(d.bed_time)) log.bedTime = d.bed_time;
    if (isTime(d.wake_time)) log.wakeTime = d.wake_time;
    Object.assign(log, cleanExtra((d.extra as Record<string, unknown>) ?? {}));
    out.days[date] = log;
    const src = (d.sources as DaySources) ?? {};
    if (Object.keys(src).length) out.daySources[date] = src;
  }

  out.weights = [...rows.weights.values()].map((w) => ({ date: String(w.date), kg: Number(w.kg) })).sort((a, b) => a.date.localeCompare(b.date));

  out.workouts = [...rows.workouts.values()]
    .map(
      (w): Workout => ({
        id: String(w.id),
        date: String(w.date),
        startedAt: Date.parse(String(w.started_at)),
        durationSec: Number(w.duration_sec) || 0,
        volume: Number(w.volume) || 0,
        exercises: (w.exercises as Workout["exercises"]) ?? [],
      }),
    )
    .sort((a, b) => a.startedAt - b.startedAt);
  return out;
}

/** JSON with sorted keys, so the same row always gives the same text. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v)
      .filter((k) => (v as Row)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((v as Row)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

/** A short fingerprint of a row, to spot changes without keeping a copy. */
export function fingerprint(row: Row): string {
  const s = stable(row);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519);
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}${s.length.toString(36)}`;
}

/** Fingerprints of what the server had at the last sync, per table and key. */
export type Snapshot = Record<TableName, Record<string, string>>;
export const emptySnapshot = (): Snapshot => ({ profiles: {}, meals: {}, day_logs: {}, weights: {}, workouts: {} });

export function snapshotOf(rows: Rows): Snapshot {
  const snap = emptySnapshot();
  for (const t of TABLES) for (const [k, r] of rows[t]) snap[t][k] = fingerprint(r);
  return snap;
}

/**
 * Three-way merge. Starts from the server's rows, then keeps every local
 * change made since the last sync: new or edited rows win, and rows deleted
 * here stay deleted. Rows deleted on another device disappear here too.
 */
export function merge(server: Rows, local: Rows, snap: Snapshot): Rows {
  const out = {} as Rows;
  for (const t of TABLES) {
    const m = new Map(server[t]);
    for (const [k, r] of local[t]) if (snap[t][k] !== fingerprint(r)) m.set(k, r);
    for (const k of Object.keys(snap[t])) if (!local[t].has(k)) m.delete(k);
    out[t] = m;
  }
  return out;
}

/** What to upload: rows that differ from the snapshot, and keys that are gone. */
export function changes(local: Rows, snap: Snapshot) {
  const result = {} as Record<TableName, { upsert: Row[]; remove: string[] }>;
  for (const t of TABLES) {
    const upsert = [...local[t]].filter(([k, r]) => snap[t][k] !== fingerprint(r)).map(([, r]) => r);
    // The profile row is never deleted by sync.
    const remove = t === "profiles" ? [] : Object.keys(snap[t]).filter((k) => !local[t].has(k));
    result[t] = { upsert, remove };
  }
  return result;
}
