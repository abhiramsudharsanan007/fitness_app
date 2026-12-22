// The "next best action" for Today: the single most useful thing to do right
// now, worked out on the device from what's logged (no AI call, so it's
// instant and free). Rules run in priority order; the first that applies wins.
// The user can wave one away ("Not now"), and the next rule takes its place.
import { dayRings, ringsClosed } from "./analytics";
import { addDays, dateKey, formatNumber, fromKey } from "./date";
import { defaultPrefs, FoodPrefs, mealBudget, suggestMeals } from "./meals";
import type { Targets } from "./health";
import type { DayLog, FoodEntry, MealType, WeightEntry, Workout } from "./store";
import { USUAL_WINDOW, UsualMeal, usualFor } from "./usual";

export type InsightAction = {
  label: string;
  to?: "/food" | "/train" | "/coach";
  log?: "water" | "sleep" | "steps" | "checkin";
  /** Open the weekly check-in for the week starting this Monday. */
  recap?: string;
  /** Log this usual meal again, in one tap. */
  usual?: UsualMeal;
};
export interface Insight {
  key: string;
  icon: "sparkles" | "trophy" | "nutrition" | "walk" | "water" | "moon" | "flame" | "sunny" | "restaurant" | "barbell";
  title: string;
  body: string;
  action?: InsightAction;
}

export interface InsightInput {
  today: string;
  /** Local hour, 0–23. */
  hour: number;
  meals: FoodEntry[];
  days: Record<string, DayLog>;
  workouts: Workout[];
  weights: WeightEntry[];
  targets: Targets;
  prefs: FoodPrefs | null;
  /** The Monday of a finished week whose check-in is waiting (lib/weekly.ts). */
  recap?: string | null;
  /** Insight keys the user waved away today. */
  skip?: string[];
}

const stepsPerMinute = 110;
/** Nudge a workout after this many days without one. */
const WORKOUT_GAP_DAYS = 4;

/** The meal that fits this hour (the same split as Eat's meal picker). */
export function mealAt(hour: number): MealType {
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 22) return "dinner";
  return "snack";
}

const daysBetween = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);

type Rule = (x: InsightInput, c: Context) => Insight | null | undefined | false;
interface Context {
  todayMeals: FoodEntry[];
  kcal: number;
  protein: number;
  day: DayLog;
  streak: number;
  /** Missed days the streak forgave (one a week). */
  freezes: number;
}

const RULES: Rule[] = [
  // A day with every ring closed deserves the top spot.
  (x) =>
    ringsClosed(dayRings(x.today, { meals: x.meals, days: x.days, workouts: x.workouts, weights: x.weights, targets: x.targets })) === 3 && {
      key: "rings",
      icon: "trophy",
      title: "All three rings closed",
      body: "Exercise, Move and Fuel are done for today. That’s a perfect day.",
    },

  // Morning, nothing about last night yet: one sheet for sleep, mood and weight.
  (x, c) =>
    x.hour >= 5 &&
    x.hour < 11 &&
    c.day.sleepHours === undefined && {
      key: "checkin-morning",
      icon: "sunny",
      title: "Good morning. How did you sleep?",
      body: "Log last night’s sleep, how you feel and your weight in one go.",
      action: { label: "Check in", log: "checkin" },
    },

  // Sunday evening and Monday: look back on the week, once.
  (x) =>
    !!x.recap && {
      key: "recap",
      icon: "sparkles",
      title: "Your week is ready",
      body: "See how it went and pick one thing for the week ahead.",
      action: { label: "See my week", recap: x.recap },
    },

  // The meal they nearly always have at this time, ready to log in one tap.
  (x, c) => {
    if (x.hour < 6) return null;
    const meal = mealAt(x.hour);
    if (c.todayMeals.some((m) => m.meal === meal)) return null;
    const usual = usualFor(x.meals, x.today, meal);
    if (!usual) return null;
    const e = usual.entry;
    return {
      key: `usual-${meal}`,
      icon: "restaurant",
      title: `Your usual ${meal}?`,
      body: `${e.name}, ${formatNumber(e.kcal)} kcal and ${Math.round(e.protein)} g protein. You had it on ${usual.days} of the last ${USUAL_WINDOW} days.`,
      action: { label: "Log it", usual },
    };
  },

  // Late in the day and short on protein: suggest a meal that fixes it.
  (x, c) => {
    const proteinLeft = Math.round(x.targets.protein - c.protein);
    if (!(x.hour >= 15 && c.todayMeals.length > 0 && proteinLeft >= 25 && x.targets.kcal - c.kcal >= 250)) return null;
    const meal: MealType = x.hour < 21 ? "dinner" : "snack";
    const budget = mealBudget(meal, x.targets, c.todayMeals, meal);
    const [idea] = suggestMeals({ meal, budget, prefs: x.prefs ?? defaultPrefs("veg"), recent: c.todayMeals.map((m) => m.name), seed: x.today, limit: 1 });
    const fix = idea ? ` ${idea.idea.name} (${formatNumber(idea.kcal)} kcal, ${Math.round(idea.protein)} g protein) would close most of it.` : "";
    return { key: "protein", icon: "nutrition", title: `${proteinLeft} g of protein to go`, body: `You’re short on protein for today.${fix}`, action: { label: "Meal ideas", to: "/food" } };
  },

  // Evening and the step goal is in reach.
  (x, c) => {
    const steps = c.day.steps ?? 0;
    const left = x.targets.steps - steps;
    if (!(x.hour >= 17 && steps > 0 && left > 0 && left <= 6000)) return null;
    const minutes = Math.max(5, Math.round(left / stepsPerMinute / 5) * 5);
    return { key: "steps", icon: "walk", title: `${formatNumber(left)} steps to go`, body: `A ${minutes}-minute walk closes your Move ring.`, action: { label: "Update steps", log: "steps" } };
  },

  // Afternoon and well behind on water.
  (x, c) => {
    const water = c.day.waterMl ?? 0;
    if (!(x.hour >= 13 && x.hour < 22 && water < x.targets.waterMl * 0.4)) return null;
    return {
      key: "water",
      icon: "water",
      title: water ? `Only ${(water / 1000).toFixed(1)} L of water so far` : "No water logged yet today",
      body: `Your goal is ${(x.targets.waterMl / 1000).toFixed(1)} L. A glass now and one with each meal gets you most of the way.`,
      action: { label: "Add water", log: "water" },
    };
  },

  // Morning after a short night.
  (x, c) => {
    const sleep = c.day.sleepHours ?? x.days[dateKey(addDays(fromKey(x.today), -1))]?.sleepHours;
    if (!(x.hour < 12 && sleep !== undefined && sleep > 0 && sleep < x.targets.sleepHours - 1)) return null;
    return { key: "sleep", icon: "moon", title: `${sleep} h of sleep last night`, body: "Go easy on hard training today, and aim for an earlier night to catch up." };
  },

  // A streak that today hasn't added to yet.
  (x, c) =>
    c.streak >= 3 &&
    c.todayMeals.length === 0 && {
      key: "streak",
      icon: "flame",
      title: `${c.streak}-day logging streak`,
      body: c.freezes ? "A missed day was forgiven (one a week is). Log a meal today to keep it going." : "Log a meal today to keep it going.",
      action: { label: "Log a meal", to: "/food" },
    },

  // Midday and the food log is still empty (for someone who does log food).
  (x, c) =>
    x.hour >= 12 &&
    x.hour < 16 &&
    c.todayMeals.length === 0 &&
    x.meals.length > 0 && {
      key: "nothing-yet",
      icon: "restaurant",
      title: "Nothing logged yet today",
      body: "Add breakfast and lunch while you still remember them. Describing them in a sentence is enough.",
      action: { label: "Log a meal", to: "/food" },
    },

  // Training has gone quiet for a few days (for someone who does train).
  (x) => {
    if (!x.workouts.length || x.hour >= 21) return null;
    const last = x.workouts.reduce((a, w) => (w.date > a ? w.date : a), "");
    const gap = daysBetween(last, x.today);
    if (gap < WORKOUT_GAP_DAYS) return null;
    return {
      key: "workout-gap",
      icon: "barbell",
      title: `${gap} days since your last workout`,
      body: "Even a short session today keeps the habit going.",
      action: { label: "Start a workout", to: "/train" },
    };
  },

  // Evening: rate the day and top up water before bed.
  (x, c) =>
    x.hour >= 20 &&
    c.day.mood === undefined && {
      key: "checkin-evening",
      icon: "moon",
      title: "How was today?",
      body: "Rate your day and add any water you missed. It takes ten seconds.",
      action: { label: "Check in", log: "checkin" },
    },

  // Otherwise, a streak worth protecting.
  (x, c) =>
    c.streak >= 3 && {
      key: "streak",
      icon: "flame",
      title: `${c.streak}-day logging streak`,
      body: "Every day this streak grows, your trends get sharper.",
    },
];

/**
 * Days in a row with a meal logged. Today not logged yet doesn't break it, and
 * neither does one missed day a week (a "streak freeze"), as long as the day
 * before it was logged: life happens, and losing a long streak to one busy day
 * makes people quit.
 */
export function loggingStreak(meals: FoodEntry[], today: string) {
  const dates = new Set(meals.map((m) => m.date));
  let days = 0;
  let freezes = 0;
  let lastFreeze = -Infinity;
  let d = fromKey(today);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
    const k = dateKey(d);
    if (dates.has(k)) {
      days++;
      continue;
    }
    if (k === today) continue; // today isn't over yet
    if (i - lastFreeze >= 7 && dates.has(dateKey(addDays(d, -1)))) {
      lastFreeze = i;
      freezes++;
      continue;
    }
    break;
  }
  return { days, freezes };
}

export function dailyInsight(x: InsightInput): Insight | null {
  const todayMeals = x.meals.filter((m) => m.date === x.today);
  const c: Context = {
    todayMeals,
    kcal: todayMeals.reduce((a, m) => a + m.kcal, 0),
    protein: todayMeals.reduce((a, m) => a + m.protein, 0),
    day: x.days[x.today] ?? {},
    ...(({ days, freezes }) => ({ streak: days, freezes }))(loggingStreak(x.meals, x.today)),
  };
  const skip = new Set(x.skip ?? []);
  for (const rule of RULES) {
    const i = rule(x, c);
    if (i && !skip.has(i.key)) return i;
  }
  return null;
}
