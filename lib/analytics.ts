// ─────────────────────────────────────────────
//  Derived numbers for rings and the Trends dashboard. Pure functions over
//  the stored logs, so they're cheap to test and reuse.
// ─────────────────────────────────────────────
import { exerciseKey } from "@/backend/lib/exercise-names";
import { RING } from "@/constants/theme";
import { addDays, dateKey, fromKey } from "./date";
import { DEFAULT_ACTIVE_MINUTES, Targets } from "./health";
import type { DayLog, FoodEntry, MealType, WeightEntry, Workout } from "./store";

export interface Logs {
  meals: FoodEntry[];
  days: Record<string, DayLog>;
  workouts: Workout[];
  weights: WeightEntry[];
  targets: Targets;
}

// ── Rings ────────────────────────────────────
export type RingKey = "exercise" | "move" | "fuel";

export interface Ring {
  key: RingKey;
  label: string;
  value: number;
  goal: number;
  unit: string;
  color: string;
  /** value / goal, uncapped (1.4 = 140%). */
  progress: number;
}

/** Outer → inner. Exercise and Fuel are split by Move so red and pink never touch. */
export const RING_META: Record<RingKey, { label: string; unit: string; color: string; hint: string }> = {
  exercise: { label: "Exercise", unit: "min", color: RING.exercise, hint: "Workouts plus other activity you log" },
  move: { label: "Move", unit: "steps", color: RING.move, hint: "Steps you enter from your phone or watch" },
  fuel: { label: "Fuel", unit: "g protein", color: RING.fuel, hint: "Protein eaten against your target" },
};

export const exerciseMinutes = (key: string, workouts: Workout[], days: Record<string, DayLog>) =>
  Math.round(
    workouts.filter((w) => w.date === key).reduce((a, w) => a + w.durationSec / 60, 0) + (days[key]?.activeMinutes ?? 0),
  );

export function dayRings(key: string, logs: Logs): Ring[] {
  const { targets, days, workouts, meals } = logs;
  const protein = meals.filter((m) => m.date === key).reduce((a, m) => a + m.protein, 0);
  const raw: Record<RingKey, { value: number; goal: number }> = {
    exercise: { value: exerciseMinutes(key, workouts, days), goal: targets.activeMinutes ?? DEFAULT_ACTIVE_MINUTES },
    move: { value: days[key]?.steps ?? 0, goal: targets.steps },
    fuel: { value: protein, goal: targets.protein },
  };
  return (["exercise", "move", "fuel"] as RingKey[]).map((k) => ({
    key: k,
    ...RING_META[k],
    ...raw[k],
    progress: raw[k].goal > 0 ? raw[k].value / raw[k].goal : 0,
  }));
}

export const ringsClosed = (rings: Ring[]) => rings.filter((r) => r.progress >= 1).length;

// ── Periods ──────────────────────────────────
export type RangeDays = 7 | 30 | 90;

/** Day keys for the `n` days ending `offset` periods ago (offset 1 = the period before). */
export function periodKeys(n: number, offset = 0) {
  const end = addDays(new Date(), -n * offset);
  return Array.from({ length: n }, (_, i) => dateKey(addDays(end, i - (n - 1))));
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export interface PeriodSummary {
  days: number;
  /** Days with at least one meal logged; averages for food use only these days. */
  foodDays: number;
  avgKcal: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  avgFiber: number;
  daysOnKcalTarget: number;
  workouts: number;
  volume: number;
  trainingMinutes: number;
  activeDays: number;
  avgSteps: number;
  avgSleep: number;
  avgWaterMl: number;
  /** Days with steps, sleep or water logged, so an empty period reads "not logged", not 0. */
  stepDays: number;
  sleepDays: number;
  waterDays: number;
  perfectDays: number;
  weightStart?: number;
  weightEnd?: number;
  loggedDays: number;
  mealKcal: Record<MealType, number>;
}

export function summarize(keys: string[], logs: Logs): PeriodSummary {
  const set = new Set(keys);
  const meals = logs.meals.filter((m) => set.has(m.date));
  const workouts = logs.workouts.filter((w) => set.has(w.date));

  const byDay = new Map<string, { kcal: number; protein: number; carbs: number; fat: number; fiber: number }>();
  for (const m of meals) {
    const d = byDay.get(m.date) ?? { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    d.kcal += m.kcal;
    d.protein += m.protein;
    d.carbs += m.carbs;
    d.fat += m.fat;
    d.fiber += m.fiber ?? 0;
    byDay.set(m.date, d);
  }
  const food = [...byDay.values()];
  const kcalTarget = logs.targets.kcal;

  const steps = keys.map((k) => logs.days[k]?.steps).filter((v): v is number => !!v);
  const sleep = keys.map((k) => logs.days[k]?.sleepHours).filter((v): v is number => !!v);
  const water = keys.map((k) => logs.days[k]?.waterMl).filter((v): v is number => !!v);

  const weights = logs.weights.filter((w) => set.has(w.date));
  const mealKcal: Record<MealType, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
  for (const m of meals) mealKcal[m.meal] += m.kcal;
  if (food.length) for (const k of Object.keys(mealKcal) as MealType[]) mealKcal[k] /= food.length;

  return {
    days: keys.length,
    foodDays: food.length,
    avgKcal: avg(food.map((d) => d.kcal)),
    avgProtein: avg(food.map((d) => d.protein)),
    avgCarbs: avg(food.map((d) => d.carbs)),
    avgFat: avg(food.map((d) => d.fat)),
    avgFiber: avg(food.map((d) => d.fiber)),
    // "On target" = within 10% either side.
    daysOnKcalTarget: food.filter((d) => Math.abs(d.kcal - kcalTarget) <= kcalTarget * 0.1).length,
    workouts: workouts.length,
    volume: workouts.reduce((a, w) => a + w.volume, 0),
    trainingMinutes: Math.round(workouts.reduce((a, w) => a + w.durationSec, 0) / 60),
    activeDays: keys.filter((k) => exerciseMinutes(k, logs.workouts, logs.days) > 0).length,
    avgSteps: avg(steps),
    avgSleep: avg(sleep),
    avgWaterMl: avg(water),
    stepDays: steps.length,
    sleepDays: sleep.length,
    waterDays: water.length,
    perfectDays: keys.filter((k) => ringsClosed(dayRings(k, logs)) === 3).length,
    weightStart: weights[0]?.kg,
    weightEnd: weights[weights.length - 1]?.kg,
    loggedDays: keys.filter((k) => byDay.has(k) || workouts.some((w) => w.date === k) || !!logs.days[k]?.steps || !!logs.days[k]?.waterMl).length,
    mealKcal,
  };
}

/** Relative change, or null when there's nothing to compare against. */
export const change = (now: number, before: number) => (before > 0 && now > 0 ? (now - before) / before : null);

// ── Series for charts ────────────────────────
export interface Point {
  key: string;
  label: string;
  value: number;
}

/**
 * One value per day, or per week for long ranges so bars stay readable.
 * `fn` returns a day's value, or null when nothing was logged that day; weekly
 * buckets average only the logged days (or sum, for totals like workouts).
 */
export function series(keys: string[], fn: (key: string) => number | null, mode: "avg" | "sum" = "avg"): Point[] {
  const weekly = keys.length > 31;
  if (!weekly) {
    return keys.map((k) => ({
      key: k,
      label: keys.length <= 7 ? fromKey(k).toLocaleDateString(undefined, { weekday: "narrow" }) : String(fromKey(k).getDate()),
      value: fn(k) ?? 0,
    }));
  }
  // Bucket backwards from today so the last bar is always the current 7 days.
  const out: Point[] = [];
  for (let end = keys.length; end > 0; end -= 7) {
    const chunk = keys.slice(Math.max(0, end - 7), end);
    const vals = chunk.map(fn).filter((v): v is number => v !== null);
    const value = mode === "sum" ? vals.reduce((a, b) => a + b, 0) : avg(vals);
    out.unshift({
      key: chunk[chunk.length - 1],
      label: fromKey(chunk[0]).toLocaleDateString(undefined, { day: "numeric", month: "short" }),
      value,
    });
  }
  return out;
}

/** Most frequently logged foods in the period. */
export function topFoods(keys: string[], meals: FoodEntry[], limit = 5) {
  const set = new Set(keys);
  const counts = new Map<string, { name: string; count: number; kcal: number }>();
  for (const m of meals) {
    if (!set.has(m.date)) continue;
    const id = m.name.trim().toLowerCase();
    const cur = counts.get(id) ?? { name: m.name, count: 0, kcal: 0 };
    cur.count += 1;
    cur.kcal += m.kcal;
    counts.set(id, cur);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || b.kcal - a.kcal).slice(0, limit);
}

/** Exercises with the most completed sets in the period. */
export function topExercises(keys: string[], workouts: Workout[], limit = 5) {
  const set = new Set(keys);
  const counts = new Map<string, { name: string; sets: number; best: number }>();
  for (const w of workouts) {
    if (!set.has(w.date)) continue;
    for (const e of w.exercises) {
      const key = exerciseKey(e.name);
      const cur = counts.get(key) ?? { name: e.name, sets: 0, best: 0 };
      cur.sets += e.sets.length;
      cur.best = Math.max(cur.best, ...e.sets.map((s) => s.weight));
      counts.set(key, cur);
    }
  }
  return [...counts.values()].sort((a, b) => b.sets - a.sets).slice(0, limit);
}
