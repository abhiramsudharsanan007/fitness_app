// Builds the coach's context: a short summary of the user's data, so answers
// are personal without sending (and paying for) the whole history.
import { lastNDays, todayKey } from "./date";
import { bmi } from "./health";
import { prefsSummary } from "./meals";
import { dayTotals, useStore } from "./store";

export function coachContext(): string {
  const s = useStore.getState();
  const p = s.profile;
  const today = todayKey();
  const t = dayTotals(s.meals.filter((m) => m.date === today));
  const week = lastNDays(7);
  const wk = s.workouts.filter((w) => week.includes(w.date));
  const loggedDays = week.filter((k) => s.meals.some((m) => m.date === k));
  const avgKcal = loggedDays.length
    ? Math.round(loggedDays.reduce((a, k) => a + dayTotals(s.meals.filter((m) => m.date === k)).kcal, 0) / loggedDays.length)
    : 0;
  const sleep = week.map((k) => s.days[k]?.sleepHours).filter((x): x is number => !!x);
  const steps = week.map((k) => s.days[k]?.steps).filter((x): x is number => !!x);
  const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : 0);
  const w = s.weights;

  return [
    `User: ${p.name}, ${p.sex}, ${p.age}y, ${p.height}cm, ${p.weight}kg (BMI ${bmi(p.weight, p.height).toFixed(1)}), goal ${p.goalWeight}kg in ${p.goalDays} days.`,
    prefsSummary(s.foodPrefs),
    `Targets/day: ${s.targets.kcal} kcal, ${s.targets.protein}g protein, ${s.targets.waterMl}ml water, ${s.targets.steps} steps.`,
    `Today: ${t.kcal} kcal, ${t.protein}g protein, ${s.days[today]?.waterMl ?? 0}ml water, ${s.days[today]?.steps ?? 0} steps.`,
    `Last 7 days: ${wk.length} workouts (${wk.map((x) => x.exercises.map((e) => e.name).join("/")).join("; ") || "none"}), avg ${avgKcal} kcal on ${loggedDays.length} logged days, avg sleep ${avg(sleep)}h, avg steps ${avg(steps)}.`,
    w.length > 1 ? `Weight trend: ${w[0].kg}kg (${w[0].date}) → ${w[w.length - 1].kg}kg (${w[w.length - 1].date}).` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export const COACH_RULES =
  "You are a friendly, evidence-based fitness and nutrition coach inside a health app. " +
  "Be specific to the user's data. Keep answers under 120 words unless asked for a plan. " +
  "Use short paragraphs or '-' bullet lists, no headings, no tables. " +
  "Only suggest foods that fit the user's diet. " +
  "Never diagnose; for pain, injury or medical issues suggest seeing a professional.";
