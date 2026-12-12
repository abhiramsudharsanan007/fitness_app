// The short summaries the AI features send to the server. The prompts
// themselves live on the server (backend/lib/prompts.js); the app sends only
// the numbers they need, so each request stays small and cheap.
import { periodKeys, summarize, topExercises } from "./analytics";
import type { CoachContext, WeeklyFacts } from "./api";
import { lastNDays, todayKey } from "./date";
import { dayTotals, useStore } from "./store";
import { hasNutritionTargets } from "./health";

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const round = (n: number, d = 0) => Math.round(n * 10 ** d) / 10 ** d;

/** What the coach knows about the user: profile, targets, today and the last 7 days. */
export function coachContext(): CoachContext {
  const s = useStore.getState();
  const p = s.profile;
  const hasTargets = hasNutritionTargets(p);
  const today = todayKey();
  const t = dayTotals(s.meals.filter((m) => m.date === today));
  const week = lastNDays(7);
  const workouts = s.workouts.filter((w) => week.includes(w.date));
  const loggedDays = week.filter((k) => s.meals.some((m) => m.date === k));
  const lifts = [...new Set(workouts.flatMap((w) => w.exercises.map((e) => e.name)))].slice(0, 12);
  const w = s.weights;

  const moods = week.map((k) => s.days[k]?.mood ?? 0).filter(Boolean);
  return {
    profile: { name: p.name || undefined, sex: p.sex, age: p.age, heightCm: hasTargets ? p.height : 0, weightKg: hasTargets ? p.weight : 0, goalWeightKg: hasTargets ? p.goalWeight : 0, goalDays: hasTargets ? p.goalDays : 0 },
    diet: s.foodPrefs ? { diet: s.foodPrefs.diet, meats: s.foodPrefs.meats, cuisines: s.foodPrefs.cuisines } : null,
    targets: { kcal: hasTargets ? s.targets.kcal : 0, protein: hasTargets ? s.targets.protein : 0, waterMl: s.targets.waterMl, steps: s.targets.steps },
    today: { kcal: hasTargets ? t.kcal : 0, protein: hasTargets ? t.protein : 0, waterMl: s.days[today]?.waterMl ?? 0, steps: s.days[today]?.steps ?? 0 },
    week: {
      workouts: workouts.length,
      lifts,
      loggedDays: loggedDays.length,
      avgKcal: hasTargets ? Math.round(avg(loggedDays.map((k) => dayTotals(s.meals.filter((m) => m.date === k)).kcal))) : 0,
      avgSleep: round(avg(week.map((k) => s.days[k]?.sleepHours ?? 0).filter(Boolean)), 1),
      avgSteps: Math.round(avg(week.map((k) => s.days[k]?.steps ?? 0).filter(Boolean))),
      // 1 (rough) to 5 (great), only when they checked in this week.
      avgMood: moods.length ? round(avg(moods), 1) : null,
    },
    weight: hasTargets && w.length > 1 ? { first: { kg: w[0].kg, date: w[0].date }, last: { kg: w[w.length - 1].kg, date: w[w.length - 1].date } } : null,
  };
}

/** This week against last week, for the weekly review. */
export function weeklyFacts(): WeeklyFacts {
  const s = useStore.getState();
  const logs = { meals: s.meals, days: s.days, workouts: s.workouts, weights: s.weights, targets: s.targets };
  const now = summarize(periodKeys(7), logs);
  const before = summarize(periodKeys(7, 1), logs);
  return {
    goal: { weightKg: s.profile.weight, goalWeightKg: s.profile.goalWeight },
    targets: { kcal: s.targets.kcal, protein: s.targets.protein, steps: s.targets.steps, sleepHours: s.targets.sleepHours },
    week: {
      foodDays: now.foodDays,
      avgKcal: Math.round(now.avgKcal),
      avgProtein: Math.round(now.avgProtein),
      workouts: now.workouts,
      volume: Math.round(now.volume),
      avgSteps: Math.round(now.avgSteps),
      avgSleep: round(now.avgSleep, 1),
      avgWaterL: round(now.avgWaterMl / 1000, 1),
      weightStart: now.weightStart ?? null,
      weightEnd: now.weightEnd ?? null,
      perfectDays: now.perfectDays,
    },
    previous: { avgKcal: Math.round(before.avgKcal), avgProtein: Math.round(before.avgProtein), workouts: before.workouts },
    lifts: topExercises(periodKeys(7), s.workouts, 3).map((l) => l.name),
  };
}
