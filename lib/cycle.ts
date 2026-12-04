// Cycle tracking from period days marked on the calendar: where each period
// started, average cycle and period length, today's cycle day, the next
// period and an estimated fertile window. Estimates only (not contraception);
// they get better with each logged cycle. Tested in tests/body.test.ts.
import { addDays, dateKey, daysBetween, fromKey } from "./date";
import type { DayLog } from "./store";

export interface CycleInfo {
  /** First day of each period, oldest first. */
  starts: string[];
  /** Average of the last six cycles (21-45 days); 28 until two periods are logged. */
  cycleLength: number;
  periodLength: number;
  /** Real cycles behind the average. */
  cyclesLogged: number;
  /** Day of the current cycle, 1 = first period day. */
  day: number | null;
  nextStart: string | null;
  /** Days until the next period; negative when it's late. */
  daysToNext: number | null;
  fertile: { from: string; to: string; ovulation: string } | null;
  phase: "period" | "follicular" | "fertile" | "luteal" | null;
  /** Today is a period day. */
  onPeriod: boolean;
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function cycleInfo(days: Record<string, DayLog>, today: string): CycleInfo {
  const periodDays = Object.keys(days)
    .filter((k) => days[k]?.period && k <= today)
    .sort();
  const set = new Set(periodDays);
  // A period starts on a period day with no period day in the 2 days before.
  const starts = periodDays.filter((k) => !set.has(dateKey(addDays(fromKey(k), -1))) && !set.has(dateKey(addDays(fromKey(k), -2))));
  const lengths = starts.slice(1).map((s, i) => daysBetween(starts[i], s)).filter((n) => n >= 21 && n <= 45).slice(-6);
  const periodLens = starts.map((s) => {
    let n = 0;
    while (n < 12 && (set.has(dateKey(addDays(fromKey(s), n))) || set.has(dateKey(addDays(fromKey(s), n + 1))))) n++;
    return Math.max(1, n);
  });
  const cycleLength = lengths.length ? Math.round(avg(lengths)) : 28;
  const periodLength = periodLens.length ? Math.max(1, Math.min(10, Math.round(avg(periodLens.slice(-6))))) : 5;
  const last = starts[starts.length - 1];
  const empty = { starts, cycleLength, periodLength, cyclesLogged: lengths.length, onPeriod: set.has(today) };
  if (!last) return { ...empty, day: null, nextStart: null, daysToNext: null, fertile: null, phase: null };

  const day = daysBetween(last, today) + 1;
  const nextStart = dateKey(addDays(fromKey(last), cycleLength));
  const ovulation = addDays(fromKey(nextStart), -14);
  const fertile = { from: dateKey(addDays(ovulation, -5)), to: dateKey(addDays(ovulation, 1)), ovulation: dateKey(ovulation) };
  const phase: CycleInfo["phase"] =
    set.has(today) || day <= periodLength ? "period" : today >= fertile.from && today <= fertile.to ? "fertile" : today < fertile.from ? "follicular" : "luteal";
  return { ...empty, day, nextStart, daysToNext: daysBetween(today, nextStart), fertile, phase };
}
