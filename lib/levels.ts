// Consistency levels: points for showing up (logging, moving, sleeping
// enough), added up from the user's own logs. Never for calories, weight or
// eating less, so there is nothing to gain from skipping food. Worked out each
// time like the awards, so nothing extra is stored. Tested in tests/levels.test.ts.
import type { DayLog, FoodEntry, Workout } from "./store";

export interface LevelLogs {
  meals: Pick<FoodEntry, "date">[];
  days: Record<string, DayLog>;
  workouts: Pick<Workout, "date">[];
}

export const POINTS = { meal: 10, moved: 20, water: 5, checkin: 5, sleepLogged: 5, sleptWell: 5, ticked: 5 } as const;
/** Enough sleep for the bonus, whatever the user's own goal is. */
export const GOOD_SLEEP = 7;
/** Exercise minutes that count as moving, without a logged workout. */
export const MOVED_MINUTES = 20;

/** Points per day. Each kind counts once a day, so logging more isn't worth more. */
export function pointsByDay({ meals, days, workouts }: LevelLogs): Map<string, number> {
  const out = new Map<string, number>();
  const add = (date: string, n: number) => out.set(date, (out.get(date) ?? 0) + n);
  for (const d of new Set(meals.map((m) => m.date))) add(d, POINTS.meal);
  const trained = new Set(workouts.map((w) => w.date));
  for (const d of trained) add(d, POINTS.moved);
  for (const [date, l] of Object.entries(days)) {
    let n = 0;
    if (!trained.has(date) && (l.activeMinutes ?? 0) >= MOVED_MINUTES) n += POINTS.moved;
    if ((l.waterMl ?? 0) > 0) n += POINTS.water;
    if (l.mood !== undefined) n += POINTS.checkin;
    if ((l.sleepHours ?? 0) > 0) n += POINTS.sleepLogged;
    if ((l.sleepHours ?? 0) >= GOOD_SLEEP) n += POINTS.sleptWell;
    if (l.habits?.length || l.meds?.length) n += POINTS.ticked;
    if (n) add(date, n);
  }
  return out;
}

/** Points needed to reach a level: 0, 100, 300, 600, 1,000 … each step is 100 longer. */
export const pointsForLevel = (level: number) => 50 * level * (level - 1);

const NAMES: [number, string][] = [
  [20, "Unshakeable"],
  [12, "Rock solid"],
  [8, "Dependable"],
  [5, "Steady"],
  [3, "Finding a rhythm"],
  [1, "Getting started"],
];

export interface Level {
  level: number;
  name: string;
  points: number;
  /** Points still to go to the next level. */
  toNext: number;
  /** 0 to 1 through this level. */
  progress: number;
}

export function levelFor(points: number): Level {
  let level = 1;
  while (points >= pointsForLevel(level + 1)) level++;
  const from = pointsForLevel(level);
  const to = pointsForLevel(level + 1);
  return { level, name: NAMES.find(([min]) => level >= min)![1], points, toNext: to - points, progress: (points - from) / (to - from) };
}

export const totalPoints = (byDay: Map<string, number>) => [...byDay.values()].reduce((a, n) => a + n, 0);
