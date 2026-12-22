// Demo mode: realistic sample data so anyone can explore the app without an
// account (e.g. from a shared link). It stays on that device, is never
// synced, and the AI features ask the visitor to create an account.
import { addDays, dateKey } from "./date";
import { computeTargets, workoutVolume } from "./health";
import { buildSuggestion, MEAL_IDEAS } from "./meals";
import type { HealthProfile } from "./health-hub";
import { isWorkout, PlanDay, suggestWeek, TrainingPlan, Weekday, weekDates, weekdayOf } from "./plan";
import type { DayLog, FoodEntry, MealType, Profile, WeightEntry, Workout } from "./store";

/** Same sequence every time, so the demo looks the same on every phone. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LIFTS: [string, number][] = [
  ["Bench press", 60],
  ["Squat", 80],
  ["Deadlift", 100],
  ["Overhead press", 40],
  ["Lat pulldown", 55],
  ["Barbell row", 55],
  ["Dumbbell curl", 12],
  ["Leg press", 120],
];

const TIMES: Record<MealType, string> = { breakfast: "08:30", lunch: "13:15", dinner: "20:00", snack: "17:00" };

export function demoData(today = new Date()) {
  const rnd = random(20261203);
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const between = (a: number, b: number) => a + (b - a) * rnd();

  const profile: Profile = { name: "Alex", sex: "male", age: 29, height: 176, weight: 76.4, goalWeight: 72, goalDays: 120, activityLevel: 1.55 };
  const t = computeTargets(profile);
  const targets = { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, waterMl: t.waterMl, steps: 9000, sleepHours: 8, activeMinutes: 30 };

  const days: Record<string, DayLog> = {};
  const meals: FoodEntry[] = [];
  const weights: WeightEntry[] = [];
  const workouts: Workout[] = [];

  for (let ago = 34; ago >= 0; ago--) {
    const date = addDays(today, -ago);
    const key = dateKey(date);
    const isToday = ago === 0;

    days[key] = isToday
      ? { steps: 4280, waterMl: 1250, sleepHours: 7.5 }
      : {
          steps: Math.round(between(5200, 12400)),
          waterMl: Math.round(between(1800, 3200) / 250) * 250,
          sleepHours: Math.round(between(6, 8.5) * 4) / 4,
          activeMinutes: Math.round(between(18, 60)),
        };

    // Check-ins and readings on past days, so the health hub has patterns to find.
    if (!isToday) {
      const d = days[key];
      const bedMin = 23 * 60 + Math.round(between(-40, 50));
      const wakeMin = (bedMin + Math.round(d.sleepHours! * 60)) % 1440;
      const hhmm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      Object.assign(d, {
        bedTime: hhmm(bedMin),
        wakeTime: hhmm(wakeMin),
        mood: Math.max(1, Math.min(5, Math.round(between(2.6, 5.2)))),
        soreness: Math.round(between(1, 3.6)),
        stress: Math.round(between(1, 3.8)),
        caffeine: Math.round(between(0, 3.6)),
        alcohol: rnd() > 0.85 ? 2 : 0,
        meds: rnd() > 0.12 ? ["demo-vitd", "demo-omega"] : ["demo-vitd"],
      } satisfies Partial<DayLog>);
      if (ago % 2 === 0) Object.assign(d, { bpSys: Math.round(between(114, 128)), bpDia: Math.round(between(72, 82)), restingHr: Math.round(between(58, 65)) });
      if (ago <= 12 && ago % 4 !== 1) d.habits = ["demo-stretch"];
      if (ago === 9) d.note = "Slept badly, neighbour's party.";
      if (ago === 16) d.note = "Great leg day, felt strong.";
      if (ago % 7 === 3) Object.assign(d, { glucose: Math.round(between(86, 99)), glucoseWhen: "fasting" as const, spo2: Math.round(between(96, 99)) });
    }

    // Tape measurements every two weeks, slowly coming down.
    if (ago % 14 === 0) {
      const r1 = (n: number) => Math.round(n * 10) / 10;
      Object.assign(days[key], { waist: r1(88.5 - (28 - ago) * 0.08), hip: r1(99 - (28 - ago) * 0.04), neck: 38.5, arm: r1(34 + (28 - ago) * 0.02) });
    }

    // Meals for the last two weeks; today only breakfast and lunch so far.
    if (ago <= 14) {
      const types: MealType[] = isToday ? ["breakfast", "lunch"] : rnd() > 0.35 ? ["breakfast", "lunch", "snack", "dinner"] : ["breakfast", "lunch", "dinner"];
      for (const meal of types) {
        const options = MEAL_IDEAS.filter((i) => i.meals.includes(meal) && !i.items.some(([n]) => /Mutton|Prawn/.test(n)));
        const s = buildSuggestion(pick(options), between(1.15, 1.45));
        meals.push({
          id: `demo-${key}-${meal}`,
          date: key,
          time: TIMES[meal],
          meal,
          name: s.idea.name,
          items: s.items,
          kcal: s.kcal,
          protein: s.protein,
          carbs: s.carbs,
          fat: s.fat,
          fiber: s.fiber,
          source: "suggestion",
        });
      }
    }

    // A weigh-in every few days, trending down towards the goal.
    if (ago % 3 === 0) weights.push({ date: key, kg: Math.round((76.4 + ago * 0.07 + between(-0.3, 0.3)) * 10) / 10 });

    // Training three or four times a week.
    if (!isToday && [1, 3, 5, 6].includes(date.getDay()) && rnd() > 0.15) {
      const lifts = [...LIFTS].sort(() => rnd() - 0.5).slice(0, 3);
      const exercises = lifts.map(([name, base], n) => {
        const weight = Math.round((base + (34 - ago) * 0.25) / 2.5) * 2.5;
        return {
          id: `demo-${key}-${n}`,
          name,
          sets: [0, 1, 2].map(() => ({ reps: Math.round(between(6, 11)), weight, done: true })),
        };
      });
      const startedAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 7, 0).getTime();
      workouts.push({ id: `demo-${key}`, date: key, startedAt, durationSec: Math.round(between(40, 70)) * 60, exercises, volume: workoutVolume(exercises) });
    }
  }
  profile.weight = weights[weights.length - 1].kg;

  const at = (ago: number, h: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago, h, 0).getTime();
  const health: HealthProfile = {
    meds: [
      { id: "demo-vitd", name: "Vitamin D3", dose: "1000 IU", when: "After breakfast" },
      { id: "demo-omega", name: "Omega-3", dose: "1 capsule", when: "With dinner" },
    ],
    medical: { bloodGroup: "B+", allergies: "Penicillin", contactName: "Sam (brother)", contactPhone: "+91 98765 43210" },
    fasting: { start: null, goalHours: 16, history: [1, 3, 5, 8].map((ago) => ({ start: at(ago + 1, 20), end: at(ago, ago === 5 ? 10 : 12) + 30 * 60000 })) },
    // A body goal set when the sample data starts, so Progress → Body shows its card.
    physique: { goal: "athletic", bodyFat: 21, bfSource: "picked", experience: "some", pace: "steady", setOn: weights[0].date, startKg: weights[0].kg },
  };

  return {
    profile,
    onboarded: true,
    targets,
    foodPrefs: { diet: "nonveg" as const, meats: ["chicken" as const, "fish" as const], cuisines: ["south" as const, "north" as const], hidden: [] },
    favorites: [],
    days,
    daySources: {},
    meals,
    weights,
    workouts,
    health,
    plan: demoPlan(workouts),
    settings: {
      appearance: "system" as const,
      checklist: { off: ["protein" as const, "steps" as const], habits: [{ id: "demo-stretch", name: "Stretch for 10 minutes", since: dateKey(addDays(today, -12)) }] },
    },
  };
}

/**
 * A 4-day week that fits the sample workouts: the days already trained this
 * week hold the exercises that were done (so they show as done, not missed),
 * and the rest of the sessions fall on today and every other day after it.
 * Today always gets one, so the demo has something to start.
 */
function demoPlan(workouts: Workout[]): TrainingPlan {
  const base = suggestWeek({ goal: "athletic", days: 4, equipment: "gym", experience: "some" });
  const sessions = Object.values(base.week).filter(isWorkout);
  const today = dateKey(new Date());
  const week: Partial<Record<Weekday, PlanDay>> = {};
  for (let wd = 0; wd < 7; wd++) week[wd as Weekday] = { rest: true };
  const dates = weekDates(today);
  let planned = 0;
  for (const d of dates.filter((x) => x < today)) {
    const w = workouts.find((x) => x.date === d);
    // At most 3, so today always has a session (late in the week too).
    if (!w || planned >= 3) continue;
    week[weekdayOf(d)] = { title: "Full body", exercises: w.exercises.map((e) => ({ name: e.name, sets: e.sets.length, reps: "8–12" })) };
    planned++;
  }
  for (let i = dates.indexOf(today), k = 0; i < 7 && planned < 4; i += 2, k++, planned++) {
    week[weekdayOf(dates[i])] = sessions[k % sessions.length];
  }
  return { ...base, week };
}
