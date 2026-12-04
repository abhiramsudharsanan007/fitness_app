// The insight engine, all worked out on the device from what's logged:
//  - sleep consistency and sleep debt,
//  - a daily readiness score (sleep, soreness, stress, mood, recent training),
//  - "what affects what": the user's own patterns (sleep after training days,
//    mood on high-protein days...),
//  - gentle alerts when a reading trends somewhere worth a look.
// Plain statistics, no AI. Not medical advice; the UI says so.
import { addDays, dateKey, fromKey } from "./date";
import type { Targets } from "./health";
import { bpCategory } from "./health-hub";
import type { DayLog, FoodEntry, WeightEntry, Workout } from "./store";
import { weightTrend } from "./trend";

type Days = Record<string, DayLog>;
const back = (today: string, n: number) => dateKey(addDays(fromKey(today), -n));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// ── Sleep ─────────────────────────────────────

/** Minutes after noon, so 23:30 and 00:30 are an hour apart, not 23. */
const fromNoon = (t: string) => {
  const m = Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m < 12 * 60 ? m + 24 * 60 - 12 * 60 : m - 12 * 60;
};
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export interface SleepStats {
  /** 0–100: how regular bedtimes and wake times were (needs 5+ nights with times). */
  consistency: number | null;
  /** Typical spread of bedtime and wake time, in minutes. */
  bedSpread: number | null;
  wakeSpread: number | null;
  /** Hours short of the target over the last 7 nights. */
  debt: number;
  avg: number | null;
  nights: number;
}

export function sleepStats(days: Days, today: string, targetHours: number): SleepStats {
  const keys = Array.from({ length: 14 }, (_, i) => back(today, i));
  const timed = keys.map((k) => days[k]).filter((d): d is DayLog => !!d?.bedTime && !!d?.wakeTime);
  const hours = keys.map((k) => days[k]?.sleepHours).filter((h): h is number => !!h);
  const week = keys.slice(0, 7).map((k) => days[k]?.sleepHours).filter((h): h is number => !!h);
  const debt = Math.round(week.reduce((a, h) => a + Math.max(0, targetHours - h), 0) * 4) / 4;
  if (timed.length < 5) return { consistency: null, bedSpread: null, wakeSpread: null, debt, avg: hours.length ? mean(hours) : null, nights: hours.length };
  const bedSpread = Math.round(sd(timed.map((d) => fromNoon(d.bedTime!))));
  const wakeSpread = Math.round(sd(timed.map((d) => mins(d.wakeTime!))));
  // 0 minutes of spread is 100; an average spread of 90 minutes or more is 0.
  const consistency = Math.round(clamp(100 - ((bedSpread + wakeSpread) / 2) * (100 / 90), 0, 100));
  return { consistency, bedSpread, wakeSpread, debt, avg: hours.length ? mean(hours) : null, nights: hours.length };
}

// ── Readiness ─────────────────────────────────

export interface Readiness {
  score: number;
  band: "push" | "steady" | "easy";
  title: string;
  advice: string;
  /** What lifted or lowered the score, most important first. */
  factors: { label: string; good: boolean }[];
}

/** Today's readiness, or null until last night's sleep is logged. */
export function readiness(today: string, days: Days, workouts: Workout[], targets: Targets): Readiness | null {
  const d = days[today] ?? {};
  if (!d.sleepHours) return null;
  const factors: Readiness["factors"] = [];
  const sleepRatio = clamp(d.sleepHours / targets.sleepHours, 0, 1);
  let score = 40 * sleepRatio;
  factors.push({ label: `${d.sleepHours} h of sleep`, good: sleepRatio >= 0.9 });

  const scale = (v: number | undefined, pts: number, label: (v: number) => string, invert = true) => {
    if (v === undefined) return pts * 0.75; // unknown: assume fairly good
    const part = invert ? (5 - v) / 4 : (v - 1) / 4;
    factors.push({ label: label(v), good: part >= 0.5 });
    return pts * part;
  };
  const LEVEL = ["", "none", "a little", "some", "quite a lot", "a lot"];
  score += scale(d.soreness, 20, (v) => `Soreness: ${LEVEL[v]}`);
  score += scale(d.stress, 15, (v) => `Stress: ${LEVEL[v]}`);
  score += scale(d.mood, 10, (v) => `Mood ${v}/5`, false);

  // Hard sessions in the last two days take a little off.
  const recent = workouts.filter((w) => w.date === back(today, 1) || w.date === back(today, 2) || w.date === today).length;
  score += recent === 0 ? 15 : recent === 1 ? 10 : 5;
  if (recent >= 2) factors.push({ label: `${recent} workouts in 2 days`, good: false });
  if (d.alcohol) {
    score -= 5;
    factors.push({ label: "Alcohol", good: false });
  }

  const s = Math.round(clamp(score, 0, 100));
  factors.sort((a, b) => Number(a.good) - Number(b.good));
  if (s >= 75) return { score: s, band: "push", title: "Ready to push", advice: "A good day for a hard session or a personal best.", factors };
  if (s >= 55) return { score: s, band: "steady", title: "Steady", advice: "Train as planned, but no need to chase records today.", factors };
  return { score: s, band: "easy", title: "Take it easy", advice: "Go lighter, walk instead, and aim for an early night.", factors };
}

// ── What affects what ─────────────────────────

export interface Finding {
  key: string;
  text: string;
  /** How big the difference is, for sorting (0–1-ish). */
  strength: number;
  better: boolean;
}

interface Signal {
  key: string;
  /** Is the factor true on day d (undefined = unknown, skip). */
  on: (d: string) => boolean | undefined;
  phrase: string;
}

/** Patterns in the last 60 days, strongest first. Each needs 4+ days on both sides. */
export function findings(today: string, days: Days, meals: FoodEntry[], workouts: Workout[], targets: Targets): Finding[] {
  const keys = Array.from({ length: 60 }, (_, i) => back(today, i + 1)); // up to yesterday
  const trained = new Set(workouts.map((w) => w.date));
  const byDay = new Map<string, FoodEntry[]>();
  for (const m of meals) byDay.set(m.date, [...(byDay.get(m.date) ?? []), m]);
  const logged = (d: string) => (byDay.get(d)?.length ?? 0) > 0;

  const signals: Signal[] = [
    { key: "trained", on: (d) => trained.has(d), phrase: "you train" },
    { key: "late", on: (d) => (logged(d) ? byDay.get(d)!.some((m) => m.time >= "21:00") : undefined), phrase: "you eat after 9 pm" },
    { key: "caffeine", on: (d) => (days[d]?.caffeine === undefined ? undefined : days[d]!.caffeine! >= 3), phrase: "you have 3+ cups of coffee or tea" },
    { key: "alcohol", on: (d) => (days[d]?.alcohol === undefined ? undefined : days[d]!.alcohol! > 0), phrase: "you drink alcohol" },
    { key: "protein", on: (d) => (logged(d) ? byDay.get(d)!.reduce((a, m) => a + m.protein, 0) >= targets.protein * 0.9 : undefined), phrase: "you hit your protein" },
    { key: "steps", on: (d) => (days[d]?.steps === undefined ? undefined : days[d]!.steps! >= targets.steps), phrase: "you reach your step goal" },
  ];

  const out: Finding[] = [];
  const compare = (s: Signal, outcome: (d: string) => number | undefined, kind: "sleep" | "mood") => {
    const yes: number[] = [];
    const no: number[] = [];
    for (const d of keys) {
      const f = s.on(d);
      const o = outcome(d);
      if (f === undefined || o === undefined) continue;
      (f ? yes : no).push(o);
    }
    if (yes.length < 4 || no.length < 4) return;
    const diff = mean(yes) - mean(no);
    if (kind === "sleep") {
      const m = Math.round(Math.abs(diff) * 60);
      if (m < 20) return;
      out.push({ key: `${s.key}-sleep`, better: diff > 0, strength: Math.abs(diff) / 1.5, text: `You sleep ${m} min ${diff > 0 ? "more" : "less"} after days ${s.phrase}.` });
    } else {
      if (Math.abs(diff) < 0.35) return;
      out.push({ key: `${s.key}-mood`, better: diff > 0, strength: Math.abs(diff) / 2, text: `Your mood is ${diff > 0 ? "better" : "lower"} on days ${s.phrase} (${diff > 0 ? "+" : "−"}${Math.abs(diff).toFixed(1)} on a 5-point scale).` });
    }
  };
  // Sleep is logged on the morning after, so the factor on day d shows in day d+1's sleep.
  const nextSleep = (d: string) => days[dateKey(addDays(fromKey(d), 1))]?.sleepHours;
  const mood = (d: string) => days[d]?.mood;
  for (const s of signals) {
    if (s.key !== "protein") compare(s, nextSleep, "sleep");
    if (s.key !== "late" && s.key !== "caffeine") compare(s, mood, "mood");
  }
  // Does a good night lift the day?
  compare({ key: "slept", on: (d) => (days[d]?.sleepHours === undefined ? undefined : days[d]!.sleepHours! >= 7), phrase: "you slept 7 hours or more" }, mood, "mood");
  return out.sort((a, b) => b.strength - a.strength).slice(0, 5);
}

// ── Alerts ────────────────────────────────────

export interface Alert {
  key: string;
  tone: "watch" | "high";
  title: string;
  body: string;
}

export function alerts(today: string, days: Days, weights: WeightEntry[], targets: Targets): Alert[] {
  const out: Alert[] = [];
  const window = (n: number, from = 0) => Array.from({ length: n }, (_, i) => days[back(today, i + from)]).filter((d): d is DayLog => !!d);
  const two = window(14);

  const bp = two.filter((d) => d.bpSys && d.bpDia);
  if (bp.length >= 3) {
    const sys = Math.round(mean(bp.map((d) => d.bpSys!)));
    const dia = Math.round(mean(bp.map((d) => d.bpDia!)));
    const c = bpCategory(sys, dia);
    if (c.tone !== "good" && c.label !== "Elevated")
      out.push({ key: "bp", tone: c.tone === "high" ? "high" : "watch", title: `Blood pressure averaging ${sys}/${dia}`, body: `Over your last ${bp.length} readings, that's in the ${c.label.toLowerCase()}. Worth mentioning to a doctor, especially if it stays there.` });
  }

  const fasting = two.filter((d) => d.glucose && d.glucoseWhen === "fasting");
  if (fasting.length >= 3) {
    const g = Math.round(mean(fasting.map((d) => d.glucose!)));
    if (g >= 100) out.push({ key: "glucose", tone: g >= 126 ? "high" : "watch", title: `Fasting glucose averaging ${g} mg/dL`, body: "That's above the usual fasting range (under 100). A doctor can tell you whether an HbA1c test makes sense." });
  }

  const recentHr = window(7).filter((d) => d.restingHr).map((d) => d.restingHr!);
  const baseHr = window(21, 7).filter((d) => d.restingHr).map((d) => d.restingHr!);
  if (recentHr.length >= 3 && baseHr.length >= 5) {
    const up = Math.round(mean(recentHr) - mean(baseHr));
    if (up >= 5) out.push({ key: "hr", tone: "watch", title: `Resting heart rate up ${up} bpm`, body: "Compared with the weeks before. Stress, short sleep, alcohol or a coming cold often do this. Rest a little more for a few days." });
  }

  const low = window(7).filter((d) => d.spo2 && d.spo2 < 92);
  if (low.length) out.push({ key: "spo2", tone: "high", title: `Blood oxygen reading of ${Math.min(...low.map((d) => d.spo2!))}%`, body: "Readings under 92% at rest are worth checking with a doctor soon, especially with breathlessness." });

  const s = sleepStats(days, today, targets.sleepHours);
  if (s.debt >= 5) out.push({ key: "debt", tone: "watch", title: `${s.debt} hours of sleep debt this week`, body: "Short nights add up. Two earlier nights in a row pay most of it back." });

  const t = weightTrend(weights.filter((w) => w.date >= back(today, 28)));
  if (t.length >= 4) {
    const first = t[0];
    const last = t[t.length - 1];
    const weeks = Math.max(1, (fromKey(last.date).getTime() - fromKey(first.date).getTime()) / (7 * 864e5));
    const perWeek = (first.trend - last.trend) / weeks;
    if (weeks >= 2 && perWeek > last.trend * 0.01) out.push({ key: "fast-loss", tone: "watch", title: "Losing weight quickly", body: `About ${perWeek.toFixed(1)} kg a week. Over 1% of body weight a week often costs muscle; a slightly higher calorie target keeps more of it.` });
  }
  return out;
}
