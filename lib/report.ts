// The doctor report: the last N days summarised in plain numbers (vitals,
// weight, sleep, activity, food, medicines), for app/report.tsx to lay out
// on one printable page. Pure maths, tested in tests/report.test.ts.
import { addDays, dateKey, fromKey } from "./date";
import type { Targets } from "./health";
import type { HealthProfile } from "./health-hub";
import type { DayLog, FoodEntry, WeightEntry, Workout } from "./store";
import { weightTrend } from "./trend";
import { alerts, sleepStats } from "./wellness";

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r = (n: number | null, d = 0) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

export interface Report {
  from: string;
  to: string;
  days: number;
  bp: { avgSys: number; avgDia: number; minSys: number; maxSys: number; count: number } | null;
  restingHr: { avg: number; count: number } | null;
  fastingGlucose: { avg: number; count: number } | null;
  otherGlucose: { avg: number; count: number } | null;
  spo2: { min: number; count: number } | null;
  weight: { first: number; latest: number; trendChange: number; count: number } | null;
  sleep: { avg: number | null; consistency: number | null; nights: number };
  activity: { avgSteps: number | null; workouts: number; avgActive: number | null };
  food: { avgKcal: number | null; avgProtein: number | null; days: number };
  meds: { name: string; dose?: string; when?: string; takenPct: number | null }[];
  readings: { date: string; bp?: string; hr?: number; glucose?: string; spo2?: number; weight?: number }[];
  alerts: { title: string; body: string }[];
  /** The user's own day notes, newest first (last 15). */
  notes: { date: string; text: string }[];
}

export function buildReport(input: {
  today: string;
  days: Record<string, DayLog>;
  meals: FoodEntry[];
  weights: WeightEntry[];
  workouts: Workout[];
  targets: Targets;
  health: HealthProfile;
  range?: number;
}): Report {
  const range = input.range ?? 90;
  const to = input.today;
  const from = dateKey(addDays(fromKey(to), -(range - 1)));
  const inRange = (d: string) => d >= from && d <= to;
  const dayKeys = Object.keys(input.days).filter(inRange).sort();
  const D = dayKeys.map((k) => ({ k, d: input.days[k] }));

  const bpDays = D.filter((x) => x.d.bpSys && x.d.bpDia);
  const hr = D.filter((x) => x.d.restingHr).map((x) => x.d.restingHr!);
  const fg = D.filter((x) => x.d.glucose && x.d.glucoseWhen === "fasting").map((x) => x.d.glucose!);
  const og = D.filter((x) => x.d.glucose && x.d.glucoseWhen !== "fasting").map((x) => x.d.glucose!);
  const ox = D.filter((x) => x.d.spo2).map((x) => x.d.spo2!);

  const ws = input.weights.filter((w) => inRange(w.date)).sort((a, b) => a.date.localeCompare(b.date));
  const trend = weightTrend(ws);
  const meals = input.meals.filter((m) => inRange(m.date));
  const mealDays = new Map<string, { kcal: number; protein: number }>();
  for (const m of meals) {
    const t = mealDays.get(m.date) ?? { kcal: 0, protein: 0 };
    mealDays.set(m.date, { kcal: t.kcal + m.kcal, protein: t.protein + m.protein });
  }
  const fullDays = [...mealDays.values()].filter((t) => t.kcal >= 800);
  const steps = D.filter((x) => x.d.steps).map((x) => x.d.steps!);
  const active = D.filter((x) => x.d.activeMinutes).map((x) => x.d.activeMinutes!);
  const sl = sleepStats(input.days, to, input.targets.sleepHours);
  const sleepHours = D.filter((x) => x.d.sleepHours).map((x) => x.d.sleepHours!);

  // Medicine adherence over the last 30 days that had anything logged.
  const recent = D.filter((x) => x.k >= dateKey(addDays(fromKey(to), -29)));
  const meds = input.health.meds.map((m) => {
    const tracked = recent.filter((x) => x.d.meds?.length || Object.keys(x.d).length);
    const took = tracked.filter((x) => x.d.meds?.includes(m.id)).length;
    return { name: m.name, dose: m.dose, when: m.when, takenPct: tracked.length ? Math.round((took / tracked.length) * 100) : null };
  });

  const readings = D.filter((x) => x.d.bpSys || x.d.restingHr || x.d.glucose || x.d.spo2)
    .slice(-25)
    .reverse()
    .map((x) => ({
      date: x.k,
      bp: x.d.bpSys ? `${x.d.bpSys}/${x.d.bpDia}` : undefined,
      hr: x.d.restingHr,
      glucose: x.d.glucose ? `${x.d.glucose}${x.d.glucoseWhen === "fasting" ? " (fasting)" : x.d.glucoseWhen === "after-meal" ? " (after meal)" : ""}` : undefined,
      spo2: x.d.spo2,
      weight: input.weights.find((w) => w.date === x.k)?.kg,
    }));

  return {
    from,
    to,
    days: range,
    bp: bpDays.length
      ? {
          avgSys: Math.round(avg(bpDays.map((x) => x.d.bpSys!))!),
          avgDia: Math.round(avg(bpDays.map((x) => x.d.bpDia!))!),
          minSys: Math.min(...bpDays.map((x) => x.d.bpSys!)),
          maxSys: Math.max(...bpDays.map((x) => x.d.bpSys!)),
          count: bpDays.length,
        }
      : null,
    restingHr: hr.length ? { avg: Math.round(avg(hr)!), count: hr.length } : null,
    fastingGlucose: fg.length ? { avg: Math.round(avg(fg)!), count: fg.length } : null,
    otherGlucose: og.length ? { avg: Math.round(avg(og)!), count: og.length } : null,
    spo2: ox.length ? { min: Math.min(...ox), count: ox.length } : null,
    weight: ws.length ? { first: ws[0].kg, latest: ws[ws.length - 1].kg, trendChange: r(trend[trend.length - 1].trend - trend[0].trend, 1)!, count: ws.length } : null,
    sleep: { avg: r(avg(sleepHours), 1), consistency: sl.consistency, nights: sleepHours.length },
    activity: { avgSteps: r(avg(steps)), workouts: input.workouts.filter((w) => inRange(w.date)).length, avgActive: r(avg(active)) },
    food: { avgKcal: r(avg(fullDays.map((t) => t.kcal))), avgProtein: r(avg(fullDays.map((t) => t.protein))), days: fullDays.length },
    meds,
    readings,
    alerts: alerts(to, input.days, input.weights, input.targets).map(({ title, body }) => ({ title, body })),
    notes: D.filter((x) => x.d.note)
      .slice(-15)
      .reverse()
      .map((x) => ({ date: x.k, text: x.d.note! })),
  };
}
