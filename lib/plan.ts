// The workout planner: a repeating week (Monday to Sunday) plus one-off
// changes for single dates, and which planned exercises were done. A
// finished workout ticks the exercises it contains, so most days tick
// themselves. "Suggest a week" builds a plan on the device from the body
// goal, days per week, equipment and experience (no AI).
// Tested in tests/plan.test.ts.
import { exerciseKey } from "@/backend/lib/exercise-names";
import { addDays, dateKey, fromKey } from "./date";
import type { BodyGoal, Experience } from "./physique";

/** Monday = 0 … Sunday = 6. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export interface PlanExercise {
  name: string;
  sets: number;
  /** e.g. "8–12", "5", "30 s", "20 min". */
  reps: string;
}

export type PlanDay = { rest: true } | { rest?: false; title: string; exercises: PlanExercise[] };

export interface TrainingPlan {
  /** The repeating week. A missing day has no plan. */
  week: Partial<Record<Weekday, PlanDay>>;
  /** One-off days that replace the week's plan on that date. */
  dates: Record<string, PlanDay>;
  /** Exercises ticked by hand, per date (lower-case names). */
  done: Record<string, string[]>;
  /** Where the week came from. */
  source?: "own" | "suggested" | "coach";
}

export const EMPTY_PLAN: TrainingPlan = { week: {}, dates: {}, done: {} };

export type Equipment = "gym" | "dumbbells" | "none";
export const EQUIPMENT: { key: Equipment; label: string }[] = [
  { key: "gym", label: "Gym" },
  { key: "dumbbells", label: "Dumbbells" },
  { key: "none", label: "No equipment" },
];

export const weekdayOf = (date: string): Weekday => ((fromKey(date).getDay() + 6) % 7) as Weekday;

/** The Monday of the week a date falls in. */
export const weekStart = (date: string) => dateKey(addDays(fromKey(date), -weekdayOf(date)));

/** The 7 dates of the week a date falls in, Monday first. */
export const weekDates = (date: string) => {
  const mon = fromKey(weekStart(date));
  return Array.from({ length: 7 }, (_, i) => dateKey(addDays(mon, i)));
};

export const isWorkout = (d: PlanDay | null | undefined): d is Extract<PlanDay, { title: string }> => !!d && !d.rest;

/** What's planned on a date: a one-off change, else the week's plan for that weekday. */
export function planFor(plan: TrainingPlan, date: string): PlanDay | null {
  return plan.dates[date] ?? plan.week[weekdayOf(date)] ?? null;
}

// Every name of one movement gives the same key, so "Bench press" in the plan
// is ticked by the library's "Barbell Bench Press - Medium Grip".
export const planKey = exerciseKey;
const norm = planKey;

/** Planned exercises done on a date: ticked by hand, or in a finished workout with a completed set. */
export function doneOn(plan: TrainingPlan, date: string, workouts: { date: string; exercises: { name: string; sets: { done: boolean }[] }[] }[]) {
  const done = new Set((plan.done[date] ?? []).map(norm));
  for (const w of workouts) if (w.date === date) for (const e of w.exercises) if (e.sets.some((s) => s.done)) done.add(norm(e.name));
  return done;
}

/** "extra": a workout on a day the plan had as rest or left empty. */
export type DayStatus = "rest" | "none" | "extra" | "done" | "partial" | "missed" | "today" | "upcoming";

/** How a planned day went. "partial" = some exercises done. */
export function dayStatus(
  plan: TrainingPlan,
  date: string,
  today: string,
  workouts: Parameters<typeof doneOn>[2],
): { status: DayStatus; done: number; total: number } {
  const day = planFor(plan, date);
  // A workout that day counts even if its exercises had other names.
  const trained = workouts.some((w) => w.date === date && w.exercises.some((e) => e.sets.some((s) => s.done)));
  if (!day || day.rest) return { status: trained ? "extra" : day ? "rest" : "none", done: 0, total: 0 };
  const ticked = doneOn(plan, date, workouts);
  const total = day.exercises.length;
  const done = day.exercises.filter((e) => ticked.has(norm(e.name))).length;
  if (total && done >= total) return { status: "done", done, total };
  if (done > 0 || trained) return { status: "partial", done, total };
  if (date === today) return { status: "today", done, total };
  return { status: date < today ? "missed" : "upcoming", done, total };
}

/** A plan's rep range, like "6–10". */
export const isRepRange = (reps: string) => /^\s*\d+\s*[–-]\s*\d+\s*$/.test(reps);

/** Reps to start a planned set with: the lifting coach's when the plan leaves a range open, else the plan's own. */
export const startReps = (reps: string, coach?: number) => (isRepRange(reps) && coach ? coach : Math.max(1, parseInt(reps, 10) || 10));

/**
 * Today's planned session that is still to do: its title and the exercises not
 * ticked yet. Null with no plan, on a rest or empty day, or once it's done.
 */
export function sessionToStart(plan: TrainingPlan, today: string, workouts: Parameters<typeof doneOn>[2]) {
  if (!hasPlan(plan)) return null;
  const day = planFor(plan, today);
  if (!isWorkout(day)) return null;
  const { status } = dayStatus(plan, today, today, workouts);
  if (status === "done" || status === "extra") return null;
  const ticked = doneOn(plan, today, workouts);
  const left = day.exercises.filter((e) => !ticked.has(norm(e.name)));
  return left.length ? { title: day.title, exercises: left, total: day.exercises.length } : null;
}

/** Planned workout days so far this week and how many were done (partial counts as half). */
export function weekAdherence(plan: TrainingPlan, today: string, workouts: Parameters<typeof doneOn>[2]) {
  let planned = 0;
  let score = 0;
  for (const d of weekDates(today)) {
    if (d > today) break;
    const s = dayStatus(plan, d, today, workouts);
    if (s.status === "rest" || s.status === "none" || s.status === "extra") continue;
    if (s.status === "today") continue; // still time today
    planned++;
    score += s.status === "done" ? 1 : s.status === "partial" ? 0.5 : 0;
  }
  return { planned, score, pct: planned ? Math.round((score / planned) * 100) : null };
}

/** Tick or untick one planned exercise on a date. */
export function toggleDone(plan: TrainingPlan, date: string, name: string): TrainingPlan {
  const list = plan.done[date] ?? [];
  const k = norm(name);
  // Older saved ticks may be in another form ("bench press"), so compare keys.
  const next = list.some((x) => norm(x) === k) ? list.filter((x) => norm(x) !== k) : [...list, k];
  const done = { ...plan.done };
  if (next.length) done[date] = next;
  else delete done[date];
  return { ...plan, done };
}

/** Set a day: for every such weekday, or only this date. */
export function setDay(plan: TrainingPlan, date: string, day: PlanDay | null, scope: "week" | "date"): TrainingPlan {
  if (scope === "date") {
    const dates = { ...plan.dates };
    if (day) dates[date] = day;
    else delete dates[date];
    return { ...plan, dates };
  }
  const week = { ...plan.week };
  const wd = weekdayOf(date);
  if (day) week[wd] = day;
  else delete week[wd];
  // A weekly change replaces any one-off change on this date.
  const dates = { ...plan.dates };
  delete dates[date];
  return { ...plan, week, dates, source: "own" };
}

/** Old one-off days and ticks (over 120 days) are dropped so the plan stays small. */
export function prunePlan(plan: TrainingPlan, today: string): TrainingPlan {
  const cutoff = dateKey(addDays(fromKey(today), -120));
  const keep = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([d]) => d >= cutoff));
  return { ...plan, dates: keep(plan.dates), done: keep(plan.done) };
}

// ── Suggest a week ────────────────────────────────────────────────────────

type Pattern = "squat" | "hinge" | "hpush" | "vpush" | "hpull" | "vpull" | "lunge" | "core" | "biceps" | "triceps" | "calves" | "shoulders" | "cardio";

const MOVES: Record<Pattern, Record<Equipment, string>> = {
  squat: { gym: "Barbell back squat", dumbbells: "Goblet squat", none: "Bodyweight squat" },
  hinge: { gym: "Romanian deadlift", dumbbells: "Dumbbell Romanian deadlift", none: "Glute bridge" },
  hpush: { gym: "Bench press", dumbbells: "Dumbbell bench press", none: "Push-up" },
  vpush: { gym: "Overhead press", dumbbells: "Dumbbell shoulder press", none: "Pike push-up" },
  hpull: { gym: "Barbell row", dumbbells: "One-arm dumbbell row", none: "Inverted row (under a sturdy table)" },
  vpull: { gym: "Lat pulldown", dumbbells: "Dumbbell pullover", none: "Pull-up or doorway row" },
  lunge: { gym: "Walking lunge", dumbbells: "Dumbbell reverse lunge", none: "Reverse lunge" },
  core: { gym: "Plank", dumbbells: "Plank", none: "Plank" },
  biceps: { gym: "Dumbbell curl", dumbbells: "Dumbbell curl", none: "Towel curl hold" },
  triceps: { gym: "Triceps pushdown", dumbbells: "Overhead dumbbell extension", none: "Bench dip" },
  calves: { gym: "Standing calf raise", dumbbells: "Dumbbell calf raise", none: "Single-leg calf raise" },
  shoulders: { gym: "Lateral raise", dumbbells: "Lateral raise", none: "Wall handstand hold" },
  cardio: { gym: "Bike or brisk walk", dumbbells: "Brisk walk", none: "Brisk walk" },
};

const DAY_TEMPLATES: Record<string, { title: string; moves: Pattern[] }> = {
  fullA: { title: "Full body A", moves: ["squat", "hpush", "hpull", "hinge", "core"] },
  fullB: { title: "Full body B", moves: ["hinge", "vpush", "vpull", "lunge", "core"] },
  upper: { title: "Upper body", moves: ["hpush", "hpull", "vpush", "vpull", "biceps", "triceps"] },
  lower: { title: "Lower body", moves: ["squat", "hinge", "lunge", "calves", "core"] },
  push: { title: "Push", moves: ["hpush", "vpush", "shoulders", "triceps"] },
  pull: { title: "Pull", moves: ["vpull", "hpull", "biceps", "core"] },
  legs: { title: "Legs", moves: ["squat", "hinge", "lunge", "calves"] },
};

/** Training days in the week for each count, spread with rest between. */
const LAYOUT: Record<number, Weekday[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

const SPLIT: Record<number, string[]> = {
  2: ["fullA", "fullB"],
  3: ["fullA", "fullB", "fullA"],
  4: ["upper", "lower", "upper", "lower"],
  5: ["push", "pull", "legs", "upper", "lower"],
  6: ["push", "pull", "legs", "push", "pull", "legs"],
};

const MAIN: Pattern[] = ["squat", "hinge", "hpush", "vpush", "hpull", "vpull"];

/** Sets and reps for a move, by goal and experience. */
function dose(p: Pattern, goal: BodyGoal, experience: Experience, equipment: Equipment): { sets: number; reps: string } {
  if (p === "core") return { sets: 3, reps: "30–45 s" };
  if (p === "cardio") return { sets: 1, reps: goal === "lean" ? "25 min" : "20 min" };
  const main = MAIN.includes(p);
  const bodyweight = equipment === "none";
  let sets = main ? 3 : 2;
  let reps = "10–12";
  if (goal === "strong") {
    sets = main ? 4 : 3;
    reps = main ? (bodyweight ? "6–10" : "4–6") : "8–10";
  } else if (goal === "muscular") {
    sets = main ? 4 : 3;
    reps = main ? "6–10" : "10–15";
  } else if (goal === "athletic") {
    sets = 3;
    reps = main ? "6–10" : "10–12";
  } else {
    // lean, toned, healthy: moderate loads, more reps, conditioning on top.
    sets = main ? 3 : 2;
    reps = main ? "8–12" : "12–15";
  }
  if (bodyweight && main) reps = goal === "strong" ? "6–10" : "10–20";
  if (experience === "new") sets = Math.min(sets, 3);
  return { sets, reps };
}

export interface SuggestInput {
  goal: BodyGoal;
  days: number;
  equipment: Equipment;
  experience: Experience;
}

/** A week of training from the goal and the days available. */
export function suggestWeek({ goal, days, equipment, experience }: SuggestInput): TrainingPlan {
  const n = Math.min(6, Math.max(2, Math.round(days)));
  const layout = LAYOUT[n];
  const split = SPLIT[n];
  const week: TrainingPlan["week"] = {};
  const conditioning = goal === "lean" || goal === "toned" || goal === "healthy" || goal === "athletic";
  layout.forEach((wd, i) => {
    const t = DAY_TEMPLATES[split[i]];
    const moves = [...t.moves];
    if (conditioning && (i % 2 === 1 || n <= 3)) moves.push("cardio");
    // New lifters: fewer moves per session.
    const trimmed = experience === "new" ? moves.filter((m, j) => j < 4 || m === "cardio") : moves;
    week[wd] = {
      title: t.title,
      exercises: trimmed.map((m) => ({ name: MOVES[m][equipment], ...dose(m, goal, experience, equipment) })),
    };
  });
  for (let wd = 0; wd < 7; wd++) if (!week[wd as Weekday]) week[wd as Weekday] = { rest: true };
  return { week, dates: {}, done: {}, source: "suggested" };
}

/** Clean a saved plan (from sync): believable shapes and sizes only. */
export function cleanPlan(v: unknown): TrainingPlan {
  if (!v || typeof v !== "object") return { ...EMPTY_PLAN };
  const p = v as Partial<TrainingPlan>;
  const day = (d: unknown): PlanDay | null => {
    if (!d || typeof d !== "object") return null;
    const x = d as Record<string, unknown>;
    if (x.rest === true) return { rest: true };
    if (typeof x.title !== "string" || !Array.isArray(x.exercises)) return null;
    const exercises = x.exercises
      .filter((e): e is PlanExercise => !!e && typeof (e as PlanExercise).name === "string" && (e as PlanExercise).name.trim() !== "")
      .slice(0, 20)
      .map((e) => ({ name: e.name.trim().slice(0, 80), sets: Math.min(20, Math.max(1, Math.round(Number(e.sets) || 3))), reps: String(e.reps ?? "").slice(0, 20) || "10" }));
    return { title: x.title.slice(0, 60) || "Workout", exercises };
  };
  const week: TrainingPlan["week"] = {};
  for (let i = 0; i < 7; i++) {
    const d = day((p.week as Record<number, unknown> | undefined)?.[i]);
    if (d) week[i as Weekday] = d;
  }
  const dates: Record<string, PlanDay> = {};
  for (const [k, d] of Object.entries(p.dates ?? {}).slice(-200)) {
    const c = day(d);
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && c) dates[k] = c;
  }
  const done: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(p.done ?? {}).slice(-200)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(list)) done[k] = list.filter((x) => typeof x === "string").slice(0, 30).map((x) => x.slice(0, 80));
  }
  const source = p.source === "suggested" || p.source === "coach" || p.source === "own" ? p.source : undefined;
  return source ? { week, dates, done, source } : { week, dates, done };
}

export const hasPlan = (p: TrainingPlan) => Object.keys(p.week).length > 0 || Object.keys(p.dates).length > 0;
