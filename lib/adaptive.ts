// ─────────────────────────────────────────────
//  Adaptive maintenance calories.
//  Formulas (Mifflin-St Jeor × activity) can be off by 10-20% for a given
//  person. Your own logs are better: if you ate X kcal a day on average and
//  your weight trend moved Y kg, your real maintenance is X − Y × 7700 / days.
//  Pure maths on the device, no AI.
// ─────────────────────────────────────────────
import { addDays, dateKey, fromKey } from "./date";
import { bmr, computeTargets, Sex, tdee } from "./health";
import type { FoodEntry, WeightEntry } from "./store";

export const KCAL_PER_KG = 7700;
const WINDOW = 28;
const MIN_FOOD_DAYS = 10;
const MIN_WEIGH_INS = 3;
const MIN_SPAN = 10;

export type Adaptive =
  | { ready: false; foodDays: number; weighIns: number; span: number; message: string }
  | {
      ready: true;
      tdee: number;
      formulaTdee: number;
      avgIntake: number;
      /** kg per week from the weight trend line (negative = losing). */
      weeklyChange: number;
      suggestedKcal: number;
      foodDays: number;
      weighIns: number;
      confidence: "low" | "medium" | "high";
    };

/** Least-squares slope of weight against day number, in kg/day. */
function slope(points: { x: number; y: number }[]) {
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  const num = points.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
  const den = points.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  return den === 0 ? 0 : num / den;
}

export function adaptiveMaintenance(
  meals: FoodEntry[],
  weights: WeightEntry[],
  profile: { weight: number; height: number; age: number; sex: Sex; activityLevel: number; goalWeight: number; goalDays: number },
): Adaptive {
  // Window ends yesterday: today's food log is usually incomplete.
  const end = addDays(new Date(), -1);
  const keys = Array.from({ length: WINDOW }, (_, i) => dateKey(addDays(end, i - (WINDOW - 1))));
  const inWindow = new Set(keys);

  const byDay = new Map<string, number>();
  for (const m of meals) if (inWindow.has(m.date)) byDay.set(m.date, (byDay.get(m.date) ?? 0) + m.kcal);
  // Ignore days that look half-logged (under 800 kcal) so they don't drag the average down.
  const foodDays = [...byDay.values()].filter((k) => k >= 800);

  const ws = weights.filter((w) => inWindow.has(w.date) || w.date === dateKey(new Date()));
  const t0 = fromKey(keys[0]).getTime();
  const pts = ws.map((w) => ({ x: (fromKey(w.date).getTime() - t0) / 864e5, y: w.kg }));
  const span = pts.length ? Math.round(pts[pts.length - 1].x - pts[0].x) : 0;

  if (foodDays.length < MIN_FOOD_DAYS || pts.length < MIN_WEIGH_INS || span < MIN_SPAN) {
    const need: string[] = [];
    if (foodDays.length < MIN_FOOD_DAYS) need.push(`${MIN_FOOD_DAYS - foodDays.length} more fully logged ${MIN_FOOD_DAYS - foodDays.length === 1 ? "day" : "days"} of food`);
    if (pts.length < MIN_WEIGH_INS) need.push(`${MIN_WEIGH_INS - pts.length} more weigh-${MIN_WEIGH_INS - pts.length === 1 ? "in" : "ins"}`);
    else if (span < MIN_SPAN) need.push(`weigh-ins spread over at least ${MIN_SPAN} days`);
    return { ready: false, foodDays: foodDays.length, weighIns: pts.length, span, message: `Needs ${need.join(" and ")} in the last 4 weeks.` };
  }

  const avgIntake = foodDays.reduce((a, b) => a + b, 0) / foodDays.length;
  const perDay = slope(pts);
  const measured = Math.round(Math.min(5000, Math.max(1200, avgIntake - perDay * KCAL_PER_KG)) / 10) * 10;
  const formulaTdee = tdee(bmr(profile.weight, profile.height, profile.age, profile.sex), profile.activityLevel);
  const confidence = foodDays.length >= 20 && pts.length >= 8 ? "high" : foodDays.length >= 14 && pts.length >= 5 ? "medium" : "low";

  return {
    ready: true,
    tdee: measured,
    formulaTdee,
    avgIntake: Math.round(avgIntake),
    weeklyChange: perDay * 7,
    suggestedKcal: computeTargets(profile, measured).kcal,
    foodDays: foodDays.length,
    weighIns: pts.length,
    confidence,
  };
}
