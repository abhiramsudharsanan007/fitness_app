// One timely line for Today: the most useful nudge right now, worked out on
// the device from what's logged (no AI call, so it's instant and free).
// Rules run in priority order; the first that applies wins.
import { dayRings, ringsClosed } from "./analytics";
import { addDays, dateKey, formatNumber, fromKey } from "./date";
import { defaultPrefs, FoodPrefs, mealBudget, suggestMeals } from "./meals";
import type { Targets } from "./health";
import type { DayLog, FoodEntry, MealType, WeightEntry, Workout } from "./store";

export type InsightAction = { label: string; to?: "/food" | "/train" | "/coach"; log?: "water" | "sleep" | "steps" };
export interface Insight {
  key: string;
  icon: "sparkles" | "trophy" | "nutrition" | "walk" | "water" | "moon" | "flame";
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
}

const stepsPerMinute = 110;

export function dailyInsight(x: InsightInput): Insight | null {
  const { today, hour, meals, days, targets } = x;
  const logs = { meals, days, workouts: x.workouts, weights: x.weights, targets };
  const todayMeals = meals.filter((m) => m.date === today);
  const kcal = todayMeals.reduce((a, m) => a + m.kcal, 0);
  const protein = todayMeals.reduce((a, m) => a + m.protein, 0);
  const day = days[today] ?? {};
  const rings = dayRings(today, logs);

  // 1. A day with every ring closed deserves the top spot.
  if (ringsClosed(rings) === 3) {
    return { key: "rings", icon: "trophy", title: "All three rings closed", body: "Exercise, Move and Fuel are done for today. That’s a perfect day." };
  }

  // 2. Late in the day and short on protein: suggest a meal that fixes it.
  const proteinLeft = Math.round(targets.protein - protein);
  if (hour >= 15 && todayMeals.length > 0 && proteinLeft >= 25 && targets.kcal - kcal >= 250) {
    const meal: MealType = hour < 21 ? "dinner" : "snack";
    const budget = mealBudget(meal, targets, todayMeals, meal);
    const [idea] = suggestMeals({ meal, budget, prefs: x.prefs ?? defaultPrefs("veg"), recent: todayMeals.map((m) => m.name), seed: today, limit: 1 });
    const fix = idea ? ` ${idea.idea.name} (${formatNumber(idea.kcal)} kcal, ${Math.round(idea.protein)} g protein) would close most of it.` : "";
    return { key: "protein", icon: "nutrition", title: `${proteinLeft} g of protein to go`, body: `You’re short on protein for today.${fix}`, action: { label: "Meal ideas", to: "/food" } };
  }

  // 3. Evening and the step goal is in reach.
  const steps = day.steps ?? 0;
  const stepsLeft = targets.steps - steps;
  if (hour >= 17 && steps > 0 && stepsLeft > 0 && stepsLeft <= 6000) {
    const minutes = Math.max(5, Math.round(stepsLeft / stepsPerMinute / 5) * 5);
    return { key: "steps", icon: "walk", title: `${formatNumber(stepsLeft)} steps to go`, body: `A ${minutes}-minute walk closes your Move ring.`, action: { label: "Update steps", log: "steps" } };
  }

  // 4. Afternoon and well behind on water.
  const water = day.waterMl ?? 0;
  if (hour >= 13 && hour < 22 && water < targets.waterMl * 0.4) {
    return {
      key: "water",
      icon: "water",
      title: water ? `Only ${(water / 1000).toFixed(1)} L of water so far` : "No water logged yet today",
      body: `Your goal is ${(targets.waterMl / 1000).toFixed(1)} L. A glass now and one with each meal gets you most of the way.`,
      action: { label: "Add water", log: "water" },
    };
  }

  // 5. Morning after a short night.
  const sleep = day.sleepHours ?? days[dateKey(addDays(fromKey(today), -1))]?.sleepHours;
  if (hour < 12 && sleep !== undefined && sleep > 0 && sleep < targets.sleepHours - 1) {
    return { key: "sleep", icon: "moon", title: `${sleep} h of sleep last night`, body: "Go easy on hard training today, and aim for an earlier night to catch up." };
  }

  // 6. Otherwise, a streak worth protecting.
  let streak = 0;
  for (let d = fromKey(today); streak < 365; d = addDays(d, -1)) {
    const k = dateKey(d);
    if (!meals.some((m) => m.date === k)) {
      if (k === today) continue; // today isn't over yet
      break;
    }
    streak++;
  }
  if (streak >= 3) {
    const loggedToday = todayMeals.length > 0;
    return {
      key: "streak",
      icon: "flame",
      title: `${streak}-day logging streak`,
      body: loggedToday ? "Every day this streak grows, your trends get sharper." : "Log a meal today to keep it going.",
      action: loggedToday ? undefined : { label: "Log a meal", to: "/food" },
    };
  }
  return null;
}
