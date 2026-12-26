// The weekly check-in: how the week went, what went well and one thing to try
// next, offered on Today from Sunday evening through Monday. Worked out on the
// device, no AI. Pure functions, tested in tests/weekly.test.ts.
import { addDays, dateKey, formatNumber, fromKey } from "./date";
import type { Targets } from "./health";
import { LevelLogs, pointsByDay } from "./levels";
import { dayStatus, isWorkout, planFor, TrainingPlan, weekDates } from "./plan";
import type { FoodEntry, Workout } from "./store";

/** From this hour on Sunday the week counts as over. */
export const SUNDAY_HOUR = 17;

/** The Monday of the week to look back on right now, or null on other days. */
export function recapWeek(today: string, hour: number): string | null {
  const monday = weekDates(today)[0];
  if (today === monday) return dateKey(addDays(fromKey(monday), -7));
  return today === weekDates(today)[6] && hour >= SUNDAY_HOUR ? monday : null;
}

/** The week "last week" means at any time: the one just finished. */
export const lastWeek = (today: string, hour: number) => recapWeek(today, hour) ?? dateKey(addDays(fromKey(weekDates(today)[0]), -7));

export interface WeekInput extends LevelLogs {
  meals: FoodEntry[];
  workouts: Workout[];
  targets: Targets;
  plan: TrainingPlan;
  /** False for teens and unfinished profiles, who get no nutrition numbers. */
  nutrition: boolean;
  today: string;
}

export interface Focus {
  key: string;
  title: string;
  body: string;
  /** Offered as a new line on the daily checklist. */
  habit?: string;
  /** Or a screen that helps, with its button's label. */
  go?: { to: "/train" | "/food"; label: string };
}

export interface WeekRecap {
  keys: string[];
  /** Days with anything logged. */
  logged: number;
  foodDays: number;
  workouts: number;
  planned: number;
  plannedDone: number;
  sleepAvg: number | null;
  points: number;
  pointsBefore: number;
  wins: string[];
  focus: Focus;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function weekRecap(monday: string, x: WeekInput): WeekRecap {
  const keys = weekDates(monday);
  const week = new Set(keys);
  const byDay = pointsByDay(x);
  const sum = (ks: string[]) => ks.reduce((a, k) => a + (byDay.get(k) ?? 0), 0);
  const meals = x.meals.filter((m) => week.has(m.date));
  const foodDays = new Set(meals.map((m) => m.date)).size;
  const workouts = x.workouts.filter((w) => week.has(w.date)).length;
  // A workout still planned for today (Sunday evening) isn't missed yet.
  const plannedDays = keys.filter((k) => isWorkout(planFor(x.plan, k)) && !["today", "upcoming"].includes(dayStatus(x.plan, k, x.today, x.workouts).status));
  // Training on a planned day counts, even with other exercises than planned.
  const trained = new Set(x.workouts.map((w) => w.date));
  const plannedDone = plannedDays.filter((k) => dayStatus(x.plan, k, x.today, x.workouts).status === "done" || trained.has(k)).length;
  const planned = plannedDays.length;
  const sleeps = keys.map((k) => x.days[k]?.sleepHours ?? 0).filter((h) => h > 0);
  const sleepAvg = mean(sleeps);
  const waters = keys.map((k) => x.days[k]?.waterMl ?? 0).filter((n) => n > 0);
  const waterAvg = mean(waters);
  const proteinAvg = foodDays ? meals.reduce((a, m) => a + m.protein, 0) / foodDays : 0;
  const stepDays = keys.filter((k) => (x.days[k]?.steps ?? 0) >= x.targets.steps && x.targets.steps > 0).length;
  const logged = keys.filter((k) => (byDay.get(k) ?? 0) > 0 || (x.days[k]?.steps ?? 0) > 0).length;
  const points = sum(keys);
  const pointsBefore = sum(keys.map((k) => dateKey(addDays(fromKey(k), -7))));

  const wins: string[] = [];
  if (planned > 0 && plannedDone === planned) wins.push(planned === 1 ? "You did your planned workout." : `You did all ${planned} planned workouts.`);
  else if (workouts > 0) wins.push(`You trained ${workouts === 1 ? "once" : `${workouts} times`}.`);
  if (foodDays >= 5) wins.push(`You logged food on ${foodDays} of 7 days.`);
  if (sleeps.length >= 3 && sleepAvg! >= x.targets.sleepHours - 0.5) wins.push(`You averaged ${formatNumber(sleepAvg!, 1)} hours of sleep.`);
  if (stepDays >= 3) wins.push(`You reached your step goal on ${stepDays} days.`);
  if (pointsBefore > 0 && points > pointsBefore) wins.push("You were more consistent than the week before.");
  if (!wins.length && logged) wins.push(`You logged something on ${logged} ${logged === 1 ? "day" : "days"}. That's a start to build on.`);

  const focus = ((): Focus => {
    if (logged < 3) return { key: "log", title: "Log one thing a day", body: "A glass of water counts. A few days in a row is enough to start seeing patterns.", habit: "Log one thing" };
    if (planned > plannedDone) {
      const missed = planned - plannedDone;
      return { key: "plan", title: "Make the plan fit your week", body: missed === 1 ? "One planned workout wasn't finished. Move it to a day that suits you, or make it shorter." : `${missed} planned workouts weren't finished. Move them to days that suit you, or make them shorter.`, go: { to: "/train", label: "Adjust my plan" } };
    }
    if (!workouts) return { key: "train", title: "Fit in two short workouts", body: "Twenty minutes each is plenty. Pick the two easiest days now.", go: { to: "/train", label: "Plan my week" } };
    if (sleeps.length >= 3 && sleepAvg! < x.targets.sleepHours - 0.75)
      return { key: "sleep", title: "Go to bed a little earlier", body: `You averaged ${formatNumber(sleepAvg!, 1)} hours against a goal of ${formatNumber(x.targets.sleepHours, 1)}. Half an hour a night closes most of that.`, habit: "In bed 30 minutes earlier" };
    if (x.nutrition && foodDays >= 3 && proteinAvg < x.targets.protein * 0.8)
      return { key: "protein", title: "Add protein to each meal", body: `You averaged ${formatNumber(proteinAvg)} g a day against a goal of ${formatNumber(x.targets.protein)} g. Meal ideas on Eat are sized to help.`, habit: "Protein with every meal" };
    if (waters.length >= 3 && waterAvg! < x.targets.waterMl * 0.75)
      return { key: "water", title: "Drink a bit more water", body: `You averaged ${formatNumber(waterAvg! / 1000, 1)} litres against a goal of ${formatNumber(x.targets.waterMl / 1000, 1)}.`, habit: "A glass of water with each meal" };
    return { key: "keep", title: "Keep doing what you're doing", body: "Nothing needs fixing. Another week like this one is the goal." };
  })();

  return { keys, logged, foodDays, workouts, planned, plannedDone, sleepAvg, points, pointsBefore, wins: wins.slice(0, 3), focus };
}
