// The daily checklist on Today: the day's goals tick themselves off as things
// are logged, next to the user's own habits and medicines, which are ticked by
// hand. The same list gives each day of the week strip its ring. Pure
// functions, tested in tests/checklist.test.ts.
import { exerciseMinutes } from "./analytics";
import { formatNumber } from "./date";
import { DEFAULT_ACTIVE_MINUTES, Targets } from "./health";
import type { Medication } from "./health-hub";
import { TrainingPlan, dayStatus, hasPlan, isWorkout, planFor } from "./plan";
import type { DayLog, FoodEntry, Workout } from "./store";

/** Something of the user's own to tick each day ("Stretch 10 minutes"). */
export interface Habit {
  id: string;
  name: string;
  /** The first day it counts, YYYY-MM-DD, so adding one doesn't change past days. */
  since: string;
}

export type AutoKey = "training" | "protein" | "water" | "sleep" | "steps" | "meds";

/** Saved in settings: goals switched off, and the user's habits. */
export interface ChecklistSettings {
  off?: AutoKey[];
  habits?: Habit[];
}

export const AUTO_ITEMS: { key: AutoKey; label: string; hint: string }[] = [
  { key: "training", label: "Training", hint: "Today’s planned workout, or your exercise minutes without a plan" },
  { key: "protein", label: "Protein", hint: "From the meals you log" },
  { key: "water", label: "Water", hint: "Your daily water goal" },
  { key: "sleep", label: "Sleep", hint: "Within half an hour of your goal" },
  { key: "steps", label: "Steps", hint: "Your daily step goal" },
  { key: "meds", label: "Medicines", hint: "The ones you’ve added in Progress → Health" },
];
const AUTO_KEYS = AUTO_ITEMS.map((i) => i.key);
/** Protein is on the calories card and both have a ring, so they're off until switched on. */
export const DEFAULT_OFF: AutoKey[] = ["protein", "steps"];

export const MAX_HABITS = 10;
export const HABIT_LENGTH = 40;
/** More medicines than this share one row, so the list stays short. */
export const MAX_MED_ROWS = 3;

/** Usable settings from whatever was saved or synced. */
export function cleanChecklist(v: unknown): { off: AutoKey[]; habits: Habit[] } {
  const s = (v && typeof v === "object" ? v : {}) as ChecklistSettings;
  const seen = new Set<string>();
  const habits = (Array.isArray(s.habits) ? s.habits : [])
    .filter((h) => h && typeof h.id === "string" && typeof h.name === "string" && h.name.trim() && !seen.has(h.id) && seen.add(h.id))
    .slice(0, MAX_HABITS)
    .map((h) => ({ id: h.id, name: h.name.trim().slice(0, HABIT_LENGTH), since: typeof h.since === "string" ? h.since : "" }));
  return { off: Array.isArray(s.off) ? AUTO_KEYS.filter((k) => s.off!.includes(k)) : DEFAULT_OFF, habits };
}

export interface CheckItem {
  key: string;
  kind: AutoKey | "habit";
  label: string;
  /** "82 of 143 g"; empty for things that are simply ticked. */
  detail: string;
  done: boolean;
  /** 0 to 1. */
  progress: number;
  /** Ticked by hand: the id saved on the day. */
  tick?: { field: "habits" | "meds"; id: string };
}

export interface ChecklistInput {
  settings: unknown;
  targets: Targets;
  /** False for teens and unfinished profiles, who get no nutrition numbers. */
  nutrition: boolean;
  plan: TrainingPlan;
  meds: Medication[];
  meals: FoodEntry[];
  days: Record<string, DayLog>;
  workouts: Workout[];
  today: string;
}

const part = (value: number, goal: number) => (goal > 0 ? Math.max(0, Math.min(1, value / goal)) : 0);

export function dayChecklist(date: string, x: ChecklistInput): CheckItem[] {
  const { off, habits } = cleanChecklist(x.settings);
  const { targets } = x;
  const day = x.days[date] ?? {};
  const out: CheckItem[] = [];
  const goal = (kind: AutoKey, label: string, value: number, target: number, detail: string, done = value >= target) => {
    if (target > 0) out.push({ key: kind, kind, label, detail, done, progress: done ? 1 : part(value, target) });
  };

  for (const k of AUTO_KEYS) {
    if (off.includes(k)) continue;
    if (k === "training") {
      if (hasPlan(x.plan)) {
        // Rest days and empty days ask for nothing.
        const planned = planFor(x.plan, date);
        if (!isWorkout(planned)) continue;
        const s = dayStatus(x.plan, date, x.today, x.workouts);
        out.push({ key: k, kind: k, label: planned.title, detail: `${s.done} of ${s.total} exercises`, done: s.status === "done", progress: part(s.done, s.total) });
      } else {
        const target = targets.activeMinutes ?? DEFAULT_ACTIVE_MINUTES;
        const min = exerciseMinutes(date, x.workouts, x.days);
        goal(k, "Exercise", min, target, `${formatNumber(min)} of ${formatNumber(target)} min`);
      }
    } else if (k === "protein") {
      if (!x.nutrition) continue;
      const g = Math.round(x.meals.reduce((a, m) => (m.date === date ? a + m.protein : a), 0));
      goal(k, "Protein", g, targets.protein, `${formatNumber(g)} of ${formatNumber(targets.protein)} g`);
    } else if (k === "water") {
      const ml = day.waterMl ?? 0;
      goal(k, "Water", ml, targets.waterMl, `${formatNumber(ml / 1000, 2)} of ${formatNumber(targets.waterMl / 1000, 2)} litres`);
    } else if (k === "sleep") {
      const h = day.sleepHours ?? 0;
      goal(k, "Sleep", h, targets.sleepHours, h ? `${formatNumber(h, 1)} of ${formatNumber(targets.sleepHours, 1)} hours` : "Not logged yet", h > 0 && h >= targets.sleepHours - 0.5);
    } else if (k === "steps") {
      const n = day.steps ?? 0;
      goal(k, "Steps", n, targets.steps, `${formatNumber(n)} of ${formatNumber(targets.steps)}`);
    } else if (k === "meds" && x.meds.length) {
      // A medicine added today shouldn't leave last week looking unfinished.
      const started = date === x.today || Object.entries(x.days).some(([d, l]) => d <= date && !!l.meds?.length);
      if (!started) continue;
      const taken = new Set(day.meds ?? []);
      if (x.meds.length <= MAX_MED_ROWS) {
        for (const m of x.meds) out.push({ key: `med-${m.id}`, kind: k, label: m.name, detail: [m.dose, m.when].filter(Boolean).join(", "), done: taken.has(m.id), progress: taken.has(m.id) ? 1 : 0, tick: { field: "meds", id: m.id } });
      } else {
        const n = x.meds.filter((m) => taken.has(m.id)).length;
        goal(k, "Medicines", n, x.meds.length, `${n} of ${x.meds.length} taken`);
      }
    }
  }

  const ticked = new Set(day.habits ?? []);
  for (const h of habits) {
    if (h.since > date) continue;
    out.push({ key: `habit-${h.id}`, kind: "habit", label: h.name, detail: "", done: ticked.has(h.id), progress: ticked.has(h.id) ? 1 : 0, tick: { field: "habits", id: h.id } });
  }
  return out;
}

export interface DayScore {
  done: number;
  total: number;
  /** For the ring: half-finished goals count for their share. 0 to 1. */
  progress: number;
}

export function dayScore(items: CheckItem[]): DayScore {
  const total = items.length;
  return { done: items.filter((i) => i.done).length, total, progress: total ? items.reduce((a, i) => a + i.progress, 0) / total : 0 };
}

/** A day's ticked ids with one switched on or off; undefined when none are left. */
export function toggleTick(ids: string[] | undefined, id: string): string[] | undefined {
  const next = ids?.includes(id) ? ids.filter((x) => x !== id) : [...(ids ?? []), id];
  return next.length ? next : undefined;
}

/** The habits with a new one added, or null when it's empty, a repeat, or one too many. */
export function withHabit(habits: Habit[], name: string, id: string, since: string): Habit[] | null {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, HABIT_LENGTH);
  if (!clean || habits.length >= MAX_HABITS || habits.some((h) => h.name.toLowerCase() === clean.toLowerCase())) return null;
  return [...habits, { id, name: clean, since }];
}

/** What the range on Today says about the climb so far. Never scolds. */
export function climbLine({ done, total, progress }: DayScore): { title: string; body: string } {
  if (!total) return { title: "A quiet day", body: "Nothing on your list today." };
  if (done === total) return { title: "Zenith", body: "You finished the day. This summit is gold." };
  const left = total - done;
  return {
    title: `${done} of ${total} done`,
    body: progress < 0.05 ? "First light. One small thing starts the climb." : left === 1 ? "One step from the summit." : progress >= 0.5 ? "Past halfway up." : "On your way up.",
  };
}

/** A stretch of days as mountains, `per` days to each, newest last. */
export function rangeOf(keys: string[], lists: CheckItem[][], per = 1) {
  const scores = lists.map(dayScore);
  const peaks: { key: string; progress: number }[] = [];
  // Counted back from today, so the newest mountain is always a full group.
  for (let end = scores.length; end > 0; end -= per) {
    const from = Math.max(0, end - per);
    const group = scores.slice(from, end);
    peaks.unshift({ key: keys[from], progress: group.reduce((a, s) => a + s.progress, 0) / group.length });
  }
  return { peaks, climbed: scores.filter((s) => s.progress > 0).length, summits: scores.filter((s) => s.total > 0 && s.done === s.total).length };
}

/** What to do next today: the first thing still open, nearest to done first. */
export function nextItem(items: CheckItem[]): CheckItem | null {
  const open = items.filter((i) => !i.done);
  return open.length ? open.reduce((a, b) => (b.progress > a.progress ? b : a)) : null;
}
