// Awards earned from your own logs, like the badges in Samsung Health and
// Apple Fitness. Worked out on the device every time, so nothing is stored
// and editing old logs keeps them honest.
import { DATA } from "@/constants/theme";
import { dayRings, Logs, ringsClosed } from "./analytics";
import { addDays, dateKey, fromKey } from "./date";
import { personalRecords } from "./records";
import type { Profile } from "./store";

export interface Award {
  id: string;
  title: string;
  /** What it takes, in plain words. */
  how: string;
  icon: string;
  color: string;
  /** Progress towards it, 0..1. 1 = earned. */
  progress: number;
  /** Short progress text for awards not yet earned, e.g. "4 of 7 days". */
  status: string;
}

/** Longest run of consecutive calendar days in `keys` (any order). */
function longestRun(keys: string[]) {
  const set = new Set(keys);
  let best = 0;
  for (const k of set) {
    if (set.has(dateKey(addDays(fromKey(k), -1)))) continue; // not the start of a run
    let n = 1;
    let d = fromKey(k);
    while (set.has(dateKey((d = addDays(d, 1))))) n++;
    best = Math.max(best, n);
  }
  return best;
}

const tier = (id: string, title: string, how: string, icon: string, color: string, value: number, goal: number, unit: string): Award => ({
  id,
  title,
  how,
  icon,
  color,
  progress: Math.min(1, value / goal),
  status:
    value >= goal
      ? "Earned"
      : unit === "kg"
        ? `${value.toFixed(1)} of ${goal.toFixed(1)} kg`
        : `${Math.floor(value).toLocaleString()} of ${goal.toLocaleString()} ${unit}`,
});

export function computeAwards(logs: Logs & { profile: Profile }): Award[] {
  const { meals, days, workouts, weights, targets, profile } = logs;
  const foodDays = [...new Set(meals.map((m) => m.date))];
  const allDays = [...new Set([...foodDays, ...Object.keys(days), ...workouts.map((w) => w.date)])];

  const perfect = allDays.filter((k) => ringsClosed(dayRings(k, logs)) === 3);
  const stepDays = Object.entries(days).filter(([, d]) => (d.steps ?? 0) >= 10_000).map(([k]) => k);
  const maxSteps = Math.max(0, ...Object.values(days).map((d) => d.steps ?? 0));
  const proteinDays = foodDays.filter((k) => meals.filter((m) => m.date === k).reduce((a, m) => a + m.protein, 0) >= targets.protein);
  const waterDays = Object.entries(days).filter(([, d]) => (d.waterMl ?? 0) >= targets.waterMl).map(([k]) => k);
  const sleepDays = Object.entries(days).filter(([, d]) => (d.sleepHours ?? 0) >= targets.sleepHours).map(([k]) => k);
  const prs = personalRecords(workouts).filter((r) => r.sessions > 1 && r.best.e1rm > r.first + 0.01).length;

  const start = weights[0]?.kg;
  const now = weights[weights.length - 1]?.kg;
  const losing = profile.goalWeight < (start ?? profile.weight);
  const moved = start !== undefined && now !== undefined ? (losing ? start - now : now - start) : 0;
  const goalGap = start !== undefined ? Math.abs(profile.goalWeight - start) : 0;

  return [
    tier("perfect-1", "Perfect day", "Close all three rings in one day", "ellipse", DATA.training, perfect.length, 1, "day"),
    tier("perfect-7", "Perfect week", "Close all three rings on 7 days in a row", "trophy", DATA.training, longestRun(perfect), 7, "days in a row"),
    tier("log-7", "Week of logging", "Log food 7 days in a row", "restaurant", DATA.calories, longestRun(foodDays), 7, "days in a row"),
    tier("log-30", "Habit formed", "Log food 30 days in a row", "calendar", DATA.calories, longestRun(foodDays), 30, "days in a row"),
    tier("steps-10k", "10K day", "Walk 10,000 steps in a day", "walk", DATA.steps, maxSteps, 10_000, "steps"),
    tier("steps-20k", "20K day", "Walk 20,000 steps in a day", "footsteps", DATA.steps, maxSteps, 20_000, "steps"),
    tier("steps-streak", "Steady stepper", "10,000 steps 7 days in a row", "trending-up", DATA.steps, longestRun(stepDays), 7, "days in a row"),
    tier("workout-1", "First workout", "Finish a workout", "barbell", DATA.training, workouts.length, 1, "workout"),
    tier("workout-25", "25 workouts", "Finish 25 workouts", "barbell", DATA.training, workouts.length, 25, "workouts"),
    tier("workout-100", "Century", "Finish 100 workouts", "medal", DATA.training, workouts.length, 100, "workouts"),
    tier("pr-3", "Getting stronger", "Set a new best on 3 different lifts", "flash", DATA.calories, prs, 3, "lifts"),
    tier("protein-7", "Protein pro", "Hit your protein target on 7 days", "nutrition", DATA.protein, proteinDays.length, 7, "days"),
    tier("water-7", "Well watered", "Reach your water goal 7 days in a row", "water", DATA.water, longestRun(waterDays), 7, "days in a row"),
    tier("sleep-7", "Well rested", "Sleep your target 7 nights in a row", "moon", DATA.sleep, longestRun(sleepDays), 7, "nights in a row"),
    tier("weight-1", "First kilo", losing ? "Lose your first kilogram" : "Gain your first kilogram", "scale", DATA.weight, Math.max(0, moved), 1, "kg"),
    tier("weight-goal", "Goal reached", "Reach your goal weight", "flag", DATA.weight, goalGap ? Math.max(0, moved) : 0, Math.max(goalGap, 0.1), "kg"),
  ];
}
