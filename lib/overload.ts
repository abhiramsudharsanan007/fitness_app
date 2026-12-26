// The lifting coach: what to aim for today on an exercise, worked out from
// the last sessions with "double progression" (add reps up to the top of the
// range, then add weight and start the range again). Also warm-up sets and
// plates per side for barbell lifts. Pure maths on the device, no AI.
import { exerciseKey } from "@/backend/lib/exercise-names";
import { e1rm } from "./records";
import type { Workout } from "./store";

export interface PlannedSet {
  reps: number;
  weight: number;
}

export interface Suggestion {
  kind: "weight" | "reps" | "match" | "deload" | "bodyweight";
  sets: PlannedSet[];
  /** One short line on what to do and why. */
  note: string;
  /** The last session's sets, for "Last time". */
  last: PlannedSet[];
}

/** Sessions with no progress before suggesting a lighter week. */
export const STALL_SESSIONS = 3;
/** Above this many reps, a set counts as "hypertrophy" work with an 8–12 range. */
const RANGE_TOP = 12;
const RANGE_BOTTOM = 8;

const LOWER = /squat|deadlift|leg press|hip thrust|lunge|rdl|romanian|good morning|calf/i;
const DUMBBELL = /dumbbell|\bdb\b|curl|lateral|raise|fly|flye|kickback|shrug/i;

/** How much to add when it's time to go up, in kg. */
export function increment(name: string) {
  if (DUMBBELL.test(name)) return 2;
  if (LOWER.test(name)) return 5;
  return 2.5;
}

const round = (kg: number, step: number) => Math.max(0, Math.round(kg / step) * step);

/** Past sessions of one exercise, oldest first, each as its sets. */
export function sessionsOf(name: string, workouts: Workout[]): PlannedSet[][] {
  // "Bench press" and the library's "Barbell Bench Press - Medium Grip" are one lift.
  const key = exerciseKey(name);
  return [...workouts]
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt)
    .flatMap((w) => w.exercises.filter((e) => exerciseKey(e.name) === key && e.sets.length))
    .map((e) => e.sets.filter((s) => s.durationSec === undefined).map((s) => ({ reps: s.reps, weight: s.weight })))
    .filter((sets) => sets.length > 0);
}

/** The last finished session of an exercise, set by set (timed sets too), for "Last time" beside today's numbers. */
export function lastSession(name: string, workouts: Workout[]): (PlannedSet & { durationSec?: number })[] {
  const key = exerciseKey(name);
  let found: Workout | undefined;
  for (const w of workouts) {
    if (!w.exercises.some((e) => exerciseKey(e.name) === key && e.sets.length)) continue;
    if (!found || w.date > found.date || (w.date === found.date && w.startedAt > found.startedAt)) found = w;
  }
  return found?.exercises.filter((e) => exerciseKey(e.name) === key).flatMap((e) => e.sets.map(({ reps, weight, durationSec }) => ({ reps, weight, durationSec }))) ?? [];
}

const best = (sets: PlannedSet[]) => Math.max(0, ...sets.map((s) => e1rm(s.weight, s.reps)));
const fmtSets = (sets: PlannedSet[]) => {
  const w = sets[0]?.weight ?? 0;
  const same = sets.every((s) => s.weight === w);
  return same ? `${w ? `${w} kg × ` : ""}${sets.map((s) => s.reps).join(", ")}` : sets.map((s) => `${s.weight}×${s.reps}`).join(", ");
};
export { fmtSets as formatSets };

/** Today's target for an exercise, or null the first time it's done. */
export function suggestNext(name: string, workouts: Workout[]): Suggestion | null {
  const history = sessionsOf(name, workouts);
  const last = history[history.length - 1];
  if (!last?.length) return null;

  // Bodyweight work (no weight logged): one more rep on every set.
  const top = Math.max(...last.map((s) => s.weight));
  if (top <= 0) {
    const sets = last.map((s) => ({ reps: s.reps + 1, weight: 0 }));
    return { kind: "bodyweight", sets, last, note: "Add one rep to each set." };
  }

  const step = increment(name);
  // Working sets are the ones at the top weight; lighter ones were warm-ups or back-offs.
  const work = last.filter((s) => s.weight === top);
  const others = last.filter((s) => s.weight !== top);
  const hyper = Math.max(...work.map((s) => s.reps)) >= RANGE_BOTTOM;
  // Strength work (under 8 reps) aims to repeat the first set's reps on every set.
  const ceiling = hyper ? RANGE_TOP : work[0].reps;

  // No progress for a few sessions: drop 10% and build back up.
  if (history.length > STALL_SESSIONS) {
    const earlier = history[history.length - 1 - STALL_SESSIONS];
    const before = best(earlier);
    const recent = history.slice(-STALL_SESSIONS);
    const topOf = (sets: PlannedSet[]) => Math.max(...sets.map((s) => s.weight));
    // A stall is the same weight (or more) without getting stronger; a session that
    // was already lighter means they're building back up, so don't drop again.
    const heldWeight = recent.every((sets) => topOf(sets) >= topOf(earlier));
    if (before > 0 && heldWeight && Math.max(...recent.map(best)) <= before + 0.01) {
      const light = round(top * 0.9, step);
      return {
        kind: "deload",
        sets: work.map(() => ({ reps: hyper ? RANGE_BOTTOM + 2 : ceiling, weight: light })),
        last,
        note: `No progress in ${STALL_SESSIONS} sessions. Drop to ${light} kg and build back up; it usually breaks the plateau.`,
      };
    }
  }

  if (work.every((s) => s.reps >= ceiling)) {
    const weight = Math.round((top + step) * 100) / 100;
    return {
      kind: "weight",
      sets: [...others, ...work.map(() => ({ reps: hyper ? RANGE_BOTTOM : ceiling, weight }))],
      last,
      note: hyper ? `You hit ${RANGE_TOP} on every set. Go up to ${weight} kg and start again at ${RANGE_BOTTOM} reps.` : `Every set done. Add ${step} kg today.`,
    };
  }

  if (hyper) {
    // One more rep on each set that's below the top of the range.
    const sets = work.map((s) => ({ reps: Math.min(RANGE_TOP, s.reps + 1), weight: top }));
    return { kind: "reps", sets: [...others, ...sets], last, note: `Same weight, one more rep on each set. At ${RANGE_TOP} on every set, the weight goes up.` };
  }
  return {
    kind: "match",
    sets: [...others, ...work.map(() => ({ reps: ceiling, weight: top }))],
    last,
    note: `Same weight. Get ${ceiling} reps on every set, then the weight goes up.`,
  };
}

/** Lifts loaded on a bar, where plates and warm-ups help. */
export const isBarbell = (name: string) =>
  /barbell|squat|bench|deadlift|overhead press|\bohp\b|military|pendlay|bent.?over row|hip thrust/i.test(name) &&
  !/dumbbell|\bdb\b|machine|smith|goblet|leg press|cable|kettlebell/i.test(name);

export const BAR_KG = 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/** Plates for each side of a 20 kg bar, biggest first; null if it can't be made exactly. */
export function platesPerSide(total: number, bar = BAR_KG): number[] | null {
  let side = (total - bar) / 2;
  if (side < 0) return null;
  const out: number[] = [];
  for (const p of PLATES) {
    while (side >= p - 1e-9) {
      out.push(p);
      side -= p;
    }
  }
  return side > 1e-9 ? null : out;
}

/** Warm-up sets before a heavy working weight: empty bar, then about 50%, 70% and 85%. */
export function warmUps(work: number, bar = BAR_KG): PlannedSet[] {
  if (work < bar + 20) return [];
  const sets: PlannedSet[] = [{ weight: bar, reps: 10 }];
  for (const [pct, reps] of [
    [0.5, 8],
    [0.7, 5],
    [0.85, 2],
  ] as const) {
    const w = Math.max(bar, Math.round((work * pct) / 2.5) * 2.5);
    if (w > sets[sets.length - 1].weight && w < work) sets.push({ weight: w, reps });
  }
  return sets;
}

/** The best estimated 1RM ever logged for this exercise (0 if none). */
export const bestE1rm = (name: string, workouts: Workout[]) => Math.max(0, ...sessionsOf(name, workouts).map(best));
