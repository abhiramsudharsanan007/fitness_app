// Pure health maths — runs on the device, costs no API calls.

export type Sex = "male" | "female";

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: "Mostly sitting", hint: "Desk job, little exercise" },
  { value: 1.375, label: "Lightly active", hint: "Exercise 1–3 days a week" },
  { value: 1.55, label: "Active", hint: "Exercise 3–5 days a week" },
  { value: 1.725, label: "Very active", hint: "Hard exercise 6–7 days a week" },
  { value: 1.9, label: "Athlete", hint: "Training twice a day" },
] as const;

export const bmi = (weightKg: number, heightCm: number) =>
  heightCm > 0 ? weightKg / (heightCm / 100) ** 2 : 0;

export function bmiCategory(value: number) {
  if (value <= 0) return "—";
  if (value < 18.5) return "Underweight";
  if (value < 25) return "Healthy";
  if (value < 30) return "Overweight";
  return "Obese";
}

/** Mifflin-St Jeor basal metabolic rate. */
export const bmr = (weightKg: number, heightCm: number, age: number, sex: Sex) =>
  Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161));

export const tdee = (bmrValue: number, activity: number) => Math.round(bmrValue * activity);

export interface Targets {
  kcal: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
  waterMl: number;
  steps: number;
  sleepHours: number;
  /** Daily exercise goal for the Exercise ring. Optional: older saved targets lack it. */
  activeMinutes?: number;
  /** Maintenance calories measured from your own logs (adaptive target), when switched on. */
  measuredTdee?: number;
}

export const DEFAULT_ACTIVE_MINUTES = 30;
export const isTeen = (age: number) => age >= 13 && age < 20;
export const hasNutritionTargets = ({ age, height, weight }: { age: number; height: number; weight: number }) =>
  !isTeen(age) && height > 0 && weight > 0;

/**
 * Daily targets from the profile and goal. A safe deficit/surplus is capped at
 * ~1 kg per week, and calories never go below a sensible floor.
 */
export function computeTargets(p: {
  weight: number;
  height: number;
  age: number;
  sex: Sex;
  activityLevel: number;
  goalWeight: number;
  goalDays: number;
}, measuredTdee?: number): Targets & { dailyDelta: number; tdee: number } {
  if (!hasNutritionTargets(p)) {
    return { kcal: 0, protein: 0, carbs: 0, fat: 0, waterMl: 2000, steps: 8000, sleepHours: 8, dailyDelta: 0, tdee: 0 };
  }
  const maintenance = measuredTdee ?? tdee(bmr(p.weight, p.height, p.age, p.sex), p.activityLevel);
  const kgToGo = p.goalWeight - p.weight;
  const rawDelta = p.goalDays > 0 ? (kgToGo * 7700) / p.goalDays : 0;
  const dailyDelta = Math.round(Math.max(-1100, Math.min(500, rawDelta)));
  const floor = p.sex === "male" ? 1500 : 1200;
  const kcal = Math.max(floor, Math.round((maintenance + dailyDelta) / 10) * 10);
  const protein = Math.round(p.weight * (kgToGo < 0 ? 2 : 1.8));
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return {
    kcal,
    protein,
    carbs,
    fat,
    waterMl: Math.round((p.weight * 35) / 250) * 250,
    steps: 8000,
    sleepHours: 8,
    measuredTdee,
    dailyDelta,
    tdee: maintenance,
  };
}

export interface WorkoutSet {
  reps: number;
  weight: number;
  done: boolean;
  durationSec?: number;
}

export function plannedSetSeconds(text: string) {
  const m = /^\s*(\d+)(?:\s*[–-]\s*\d+)?\s*(min(?:utes?)?|s(?:ec(?:onds?)?)?)\s*$/i.exec(text);
  return m ? Math.min(7200, Math.max(1, Number(m[1]) * (m[2].toLowerCase().startsWith("m") ? 60 : 1))) : undefined;
}

export const setVolume = (s: WorkoutSet) => (s.done ? s.reps * s.weight : 0);

export const workoutVolume = (exercises: { sets: WorkoutSet[] }[]) =>
  exercises.reduce((sum, e) => sum + e.sets.reduce((a, s) => a + setVolume(s), 0), 0);

export const completedSets = (exercises: { sets: WorkoutSet[] }[]) =>
  exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.done).length, 0);

/** Consecutive days (ending today or yesterday) on which `isActive(day)` is true. */
export function streak(dayKeys: string[], isActive: (key: string) => boolean) {
  // dayKeys: oldest → newest, ending today
  let count = 0;
  let i = dayKeys.length - 1;
  if (!isActive(dayKeys[i])) i--; // today not logged yet doesn't break the streak
  for (; i >= 0; i--) {
    if (isActive(dayKeys[i])) count++;
    else break;
  }
  return count;
}
