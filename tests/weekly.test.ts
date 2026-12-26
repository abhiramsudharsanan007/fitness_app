import { describe, expect, it } from "vitest";

import type { FoodEntry, Workout } from "@/lib/store";
import { lastWeek, recapWeek, weekRecap, WeekInput } from "@/lib/weekly";
import { dailyInsight } from "@/lib/insight";

const MON = "2026-12-14";
const KEYS = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];
const NEXT = "2026-12-21";
const targets = { kcal: 2200, protein: 120, carbs: 250, fat: 70, waterMl: 2500, steps: 8000, sleepHours: 8, activeMinutes: 30, dailyDelta: 0, tdee: 2200 } as WeekInput["targets"];
const meal = (date: string, protein = 120) => ({ id: date, date, time: "13:00", meal: "lunch", name: "x", items: [], kcal: 1, protein, carbs: 0, fat: 0 }) as unknown as FoodEntry;
const workout = (date: string, name = "Squat") => ({ id: date, date, startedAt: 0, durationSec: 1800, volume: 0, exercises: [{ id: "e", name, sets: [{ reps: 5, weight: 50, done: true }] }] }) as Workout;
const day = { title: "Legs", exercises: [{ name: "Squat", sets: 3, reps: "5" }] };
const plan = (n: number) => ({ week: Array.from({ length: 7 }, (_, i) => (i < n ? day : null)), dates: {}, done: {} }) as unknown as WeekInput["plan"];
const input = (p: Partial<WeekInput> = {}): WeekInput => ({ meals: [], days: {}, workouts: [], targets, plan: plan(0), nutrition: true, today: NEXT, ...p });
const good = Object.fromEntries(KEYS.map((k) => [k, { sleepHours: 8, waterMl: 2500 }]));

describe("weekly check-in", () => {
  it("is offered from Sunday evening through Monday", () => {
    expect(recapWeek("2026-12-20", 16)).toBeNull();
    expect(recapWeek("2026-12-20", 17)).toBe(MON);
    expect(recapWeek(NEXT, 0)).toBe(MON);
    expect(recapWeek("2026-12-22", 9)).toBeNull();
    expect(lastWeek("2026-12-22", 9)).toBe(MON);
    expect(lastWeek("2026-12-20", 9)).toBe("2026-12-07");
  });
  it("counts the week and says what went well", () => {
    const r = weekRecap(MON, input({ meals: [...KEYS, "2026-12-13"].map((k) => meal(k)), days: good, workouts: [workout(KEYS[0]), workout(KEYS[1])], plan: plan(2) }));
    expect(r).toMatchObject({ logged: 7, foodDays: 7, workouts: 2, planned: 2, plannedDone: 2, sleepAvg: 8, points: 7 * 25 + 40, pointsBefore: 10 });
    expect(r.wins[0]).toBe("You did all 2 planned workouts.");
    expect(r.focus.key).toBe("keep");
  });
  it("counts a planned day trained with other exercises", () => {
    const r = weekRecap(MON, input({ workouts: [workout(KEYS[0], "Deadlift")], plan: plan(1) }));
    expect(r).toMatchObject({ planned: 1, plannedDone: 1 });
  });
  it("picks one thing to try, the most useful first", () => {
    const busy = { meals: KEYS.map((k) => meal(k)), days: good, workouts: [workout(KEYS[0])] };
    expect(weekRecap(MON, input()).focus.key).toBe("log");
    expect(weekRecap(MON, input({ ...busy, plan: plan(3) })).focus).toMatchObject({ key: "plan", go: { to: "/train" } });
    expect(weekRecap(MON, input({ ...busy, workouts: [] })).focus.key).toBe("train");
    expect(weekRecap(MON, input({ ...busy, days: Object.fromEntries(KEYS.map((k) => [k, { sleepHours: 6 }])) })).focus.key).toBe("sleep");
    expect(weekRecap(MON, input({ ...busy, meals: KEYS.map((k) => meal(k, 50)) })).focus.key).toBe("protein");
    // Teens get no nutrition numbers.
    expect(weekRecap(MON, input({ ...busy, nutrition: false, meals: KEYS.map((k) => meal(k, 50)) })).focus.key).toBe("keep");
  });
  it("doesn't call tonight's workout missed on Sunday evening", () => {
    const r = weekRecap(MON, input({ today: KEYS[6], days: good, plan: { ...plan(0), week: [null, null, null, null, null, null, day] } as unknown as WeekInput["plan"] }));
    expect(r.planned).toBe(0);
  });
  it("shows on Today once", () => {
    const x = { today: NEXT, hour: 9, meals: [], days: { [NEXT]: { sleepHours: 8 } }, workouts: [], weights: [], targets, prefs: null };
    expect(dailyInsight({ ...x, recap: MON })?.key).toBe("recap");
    expect(dailyInsight({ ...x, recap: null })?.key).not.toBe("recap");
  });
});
