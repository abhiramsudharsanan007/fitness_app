// Personal records from logged workouts. Pure maths, no API calls.
import type { Workout } from "./store";

/** Estimated one-rep max (Epley). Reps above 12 are capped, where the formula stops being useful. */
export const e1rm = (weight: number, reps: number) => (weight > 0 && reps > 0 ? weight * (1 + Math.min(reps, 12) / 30) : 0);

export interface LiftRecord {
  name: string;
  best: { weight: number; reps: number; e1rm: number; date: string };
  heaviest: number;
  sessions: number;
  /** Best e1RM in the first and the latest session, to show progress. */
  first: number;
  latest: number;
}

const bestSet = (sets: { weight: number; reps: number }[]) =>
  sets.reduce<{ weight: number; reps: number; e1rm: number } | null>((b, s) => {
    const v = e1rm(s.weight, s.reps);
    return v > (b?.e1rm ?? 0) ? { weight: s.weight, reps: s.reps, e1rm: v } : b;
  }, null);

export function personalRecords(workouts: Workout[]): LiftRecord[] {
  const byName = new Map<string, LiftRecord>();
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
  for (const w of sorted) {
    for (const ex of w.exercises) {
      const b = bestSet(ex.sets);
      if (!b) continue;
      const heaviest = Math.max(...ex.sets.map((s) => s.weight));
      const r = byName.get(ex.name);
      if (!r) {
        byName.set(ex.name, { name: ex.name, best: { ...b, date: w.date }, heaviest, sessions: 1, first: b.e1rm, latest: b.e1rm });
      } else {
        r.sessions++;
        r.latest = b.e1rm;
        r.heaviest = Math.max(r.heaviest, heaviest);
        if (b.e1rm > r.best.e1rm) r.best = { ...b, date: w.date };
      }
    }
  }
  return [...byName.values()].sort((a, b) => b.sessions - a.sessions || b.best.e1rm - a.best.e1rm);
}

/** Lifts in `w` that beat every earlier session's estimated 1RM. */
export function newRecords(w: Workout, earlier: Workout[]) {
  const before = new Map(personalRecords(earlier).map((r) => [r.name, r.best.e1rm]));
  return w.exercises.flatMap((ex) => {
    const b = bestSet(ex.sets);
    const prev = before.get(ex.name);
    return b && prev !== undefined && b.e1rm > prev + 0.01 ? [{ name: ex.name, weight: b.weight, reps: b.reps }] : [];
  });
}
