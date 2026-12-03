// One place that knows each health metric: its name, unit, colour, how to read
// a day's value, and what it means. The metric detail page and its tests use it.
import { exerciseMinutes } from "./analytics";
import { addDays, dateKey, fromKey } from "./date";
import type { DayField, DayLog, DaySources, WeightEntry, Workout } from "./store";

export type MetricKind = "steps" | "exercise" | "sleep" | "water" | "weight";
export const METRIC_KINDS: MetricKind[] = ["steps", "exercise", "sleep", "water", "weight"];

export interface MetricInfo {
  title: string;
  unit: string;
  digits: number;
  /** Key into DATA colours. */
  color: "steps" | "training" | "sleep" | "water" | "weight";
  icon: "footsteps" | "flame" | "moon" | "water" | "scale";
  /** The day field it is stored in (weight has its own list). */
  field?: DayField;
  /** Totals add up over a day; weight is a reading. */
  average: "per day" | "per night" | "";
  about: string;
}

export const METRICS: Record<MetricKind, MetricInfo> = {
  steps: {
    title: "Steps",
    unit: "steps",
    digits: 0,
    color: "steps",
    icon: "footsteps",
    field: "steps",
    average: "per day",
    about: "Steps are the simplest measure of how much you move outside workouts. Around 7,000 to 10,000 a day is linked with better heart health and a longer life, and every extra thousand helps.",
  },
  exercise: {
    title: "Exercise",
    unit: "min",
    digits: 0,
    color: "training",
    icon: "flame",
    field: "activeMinutes",
    average: "per day",
    about: "Minutes of purposeful movement: your logged workouts plus walks, sport, cycling or yoga you add here. Health guidelines suggest 150 minutes a week, about 30 on most days.",
  },
  sleep: {
    title: "Sleep",
    unit: "h",
    digits: 1,
    color: "sleep",
    icon: "moon",
    field: "sleepHours",
    average: "per night",
    about: "Adults do best on 7 to 9 hours. Short sleep raises appetite and makes training feel harder, so it shows up in your weight and energy too. A steady bedtime matters as much as the total.",
  },
  water: {
    title: "Water",
    unit: "L",
    digits: 2,
    color: "water",
    icon: "water",
    field: "waterMl",
    average: "per day",
    about: "Your target comes from your weight. Food covers part of your water needs, so treat it as a guide: drink more on hot days and around workouts.",
  },
  weight: {
    title: "Weight",
    unit: "kg",
    digits: 1,
    color: "weight",
    icon: "scale",
    average: "",
    about: "Weight moves up and down by a kilo or more from day to day with water and food. Weigh in the morning, a few times a week, and watch the trend rather than any single number.",
  },
};

export interface MetricData {
  days: Record<string, DayLog>;
  daySources: Record<string, DaySources>;
  weights: WeightEntry[];
  workouts: Workout[];
}

/** A day's value in display units, or null when nothing was logged. */
export function metricValue(kind: MetricKind, key: string, d: MetricData): number | null {
  const day = d.days[key];
  switch (kind) {
    case "steps":
      return day?.steps || null;
    case "exercise":
      return exerciseMinutes(key, d.workouts, d.days) || null;
    case "sleep":
      return day?.sleepHours || null;
    case "water":
      return day?.waterMl ? day.waterMl / 1000 : null;
    case "weight":
      return d.weights.find((w) => w.date === key)?.kg ?? null;
  }
}

export interface MetricStats {
  /** Average over logged days (for weight, the latest reading). */
  value: number | null;
  logged: number;
  min: number | null;
  max: number | null;
}

export function metricStats(kind: MetricKind, keys: string[], d: MetricData): MetricStats {
  const vals = keys.map((k) => metricValue(kind, k, d)).filter((v): v is number => v !== null);
  if (!vals.length) return { value: null, logged: 0, min: null, max: null };
  const value = kind === "weight" ? vals[vals.length - 1] : vals.reduce((a, b) => a + b, 0) / vals.length;
  return { value, logged: vals.length, min: Math.min(...vals), max: Math.max(...vals) };
}

/** The last `n` days ending today, oldest first, optionally shifted back by whole periods. */
export function rangeKeys(n: number, periodsBack = 0, today = new Date()) {
  const end = addDays(today, -n * periodsBack);
  return Array.from({ length: n }, (_, i) => dateKey(addDays(end, i - n + 1)));
}

/** "Up 6% on the previous 7 days", or "" when there is nothing to compare. */
export function compareLine(kind: MetricKind, now: number | null, before: number | null, days: number) {
  if (now === null || before === null || before === 0) return "";
  const span = days === 7 ? "week" : days === 30 ? "30 days" : days === 182 ? "6 months" : "year";
  if (kind === "weight") {
    const diff = now - before;
    if (Math.abs(diff) < 0.05) return `Same as the previous ${span}`;
    return `${diff < 0 ? "Down" : "Up"} ${Math.abs(diff).toFixed(1)} kg on the previous ${span}`;
  }
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return `Same as the previous ${span}`;
  return `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% on the previous ${span}`;
}

export interface MetricEntry {
  date: string;
  value: number;
  /** App it was imported from; absent when typed in here. */
  source?: string;
  /** Exercise from a logged workout can't be edited here. */
  fromWorkout?: boolean;
}

/** Logged values, newest first. */
export function metricEntries(kind: MetricKind, d: MetricData, limit = 60): MetricEntry[] {
  if (kind === "weight") {
    return [...d.weights]
      .reverse()
      .slice(0, limit)
      .map((w) => ({ date: w.date, value: w.kg }));
  }
  const field = METRICS[kind].field!;
  const dates = new Set(Object.keys(d.days));
  if (kind === "exercise") for (const w of d.workouts) dates.add(w.date);
  return [...dates]
    .sort()
    .reverse()
    .map((date) => {
      const value = metricValue(kind, date, d);
      if (value === null) return null;
      const typed = d.days[date]?.[field];
      const entry: MetricEntry = { date, value, source: d.daySources[date]?.[field] };
      if (kind === "exercise" && !typed) entry.fromWorkout = true;
      return entry;
    })
    .filter((e): e is MetricEntry => e !== null)
    .slice(0, limit);
}

/** "1–7 Dec 2026" style label for a range of date keys. */
export function rangeLabel(keys: string[]) {
  if (!keys.length) return "";
  const a = fromKey(keys[0]);
  const b = fromKey(keys[keys.length - 1]);
  const sameYear = a.getFullYear() === b.getFullYear();
  const left = a.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
  const right = b.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  return `${left} – ${right}`;
}
