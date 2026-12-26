import { lastSession } from "@/lib/overload";
import { describe, expect, it } from "vitest";

import { autoStep, paceNote } from "@/lib/adaptive";
import { increment, isBarbell, platesPerSide, suggestNext, warmUps } from "@/lib/overload";
import type { Workout } from "@/lib/store";
import { weightTrend } from "@/lib/trend";

let n = 0;
const session = (name: string, sets: [number, number][], day = ++n): Workout => ({
  id: `w${day}`,
  date: `2026-11-${String(day).padStart(2, "0")}`,
  startedAt: day,
  durationSec: 3000,
  exercises: [{ id: `e${day}`, name, sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })) }],
  volume: 0,
});

describe("lifting coach", () => {
  it("says nothing the first time", () => {
    expect(suggestNext("Bench press", [])).toBeNull();
  });

  it("adds a rep to each set below the top of the 8–12 range", () => {
    const s = suggestNext("Bench press", [session("Bench press", [[60, 8], [60, 8], [60, 7]])]);
    expect(s?.kind).toBe("reps");
    expect(s?.sets).toEqual([
      { weight: 60, reps: 9 },
      { weight: 60, reps: 9 },
      { weight: 60, reps: 8 },
    ]);
  });

  it("adds weight once every set reaches 12, and restarts at 8", () => {
    const s = suggestNext("Bench press", [session("Bench press", [[60, 12], [60, 12], [60, 12]])]);
    expect(s?.kind).toBe("weight");
    expect(s?.sets.every((x) => x.weight === 62.5 && x.reps === 8)).toBe(true);
  });

  it("uses bigger jumps for legs and smaller ones for dumbbells", () => {
    expect(increment("Back squat")).toBe(5);
    expect(increment("Dumbbell curl")).toBe(2);
    expect(increment("Bench press")).toBe(2.5);
  });

  it("keeps strength work at its reps and adds weight when all sets are done", () => {
    expect(suggestNext("Back squat", [session("Back squat", [[100, 5], [100, 5], [100, 5]])])?.sets[0]).toEqual({ weight: 105, reps: 5 });
    const missed = suggestNext("Back squat", [session("Back squat", [[100, 5], [100, 5], [100, 3]])]);
    expect(missed?.kind).toBe("match");
    expect(missed?.sets.every((x) => x.reps === 5 && x.weight === 100)).toBe(true);
  });

  it("keeps warm-up sets and only progresses the working sets", () => {
    const s = suggestNext("Bench press", [session("Bench press", [[40, 10], [60, 12], [60, 12]])]);
    expect(s?.sets).toEqual([
      { weight: 40, reps: 10 },
      { weight: 62.5, reps: 8 },
      { weight: 62.5, reps: 8 },
    ]);
  });

  it("suggests a lighter session after three with no progress", () => {
    const flat = [1, 2, 3, 4].map(() => session("Overhead press", [[40, 8], [40, 8], [40, 7]]));
    const s = suggestNext("Overhead press", flat);
    expect(s?.kind).toBe("deload");
    expect(s?.sets[0].weight).toBe(35);
    // After the lighter session, build back up instead of dropping again.
    const after = suggestNext("Overhead press", [...flat, session("Overhead press", [[35, 10], [35, 10], [35, 10]])]);
    expect(after?.kind).toBe("reps");
    expect(after?.sets[0]).toEqual({ weight: 35, reps: 11 });
  });

  it("adds reps for bodyweight work", () => {
    expect(suggestNext("Pull-up", [session("Pull-up", [[0, 6], [0, 5]])])?.sets).toEqual([
      { weight: 0, reps: 7 },
      { weight: 0, reps: 6 },
    ]);
  });

  it("works out the plates on each side of a 20 kg bar", () => {
    expect(platesPerSide(100)).toEqual([25, 15]);
    expect(platesPerSide(62.5)).toEqual([20, 1.25]);
    expect(platesPerSide(20)).toEqual([]);
    expect(platesPerSide(61)).toBeNull();
  });

  it("builds warm-ups up to the working weight", () => {
    expect(warmUps(100)).toEqual([
      { weight: 20, reps: 10 },
      { weight: 50, reps: 8 },
      { weight: 70, reps: 5 },
      { weight: 85, reps: 2 },
    ]);
    expect(warmUps(30)).toEqual([]);
  });

  it("knows which lifts are on a barbell", () => {
    expect(isBarbell("Bench press")).toBe(true);
    expect(isBarbell("Dumbbell bench press")).toBe(false);
    expect(isBarbell("Leg press")).toBe(false);
  });
});

describe("trend weight and the smart target", () => {
  it("smooths weigh-ins and copes with gaps", () => {
    const t = weightTrend([
      { date: "2026-12-01", kg: 80 },
      { date: "2026-12-02", kg: 81 },
      { date: "2026-12-12", kg: 78 },
    ]);
    expect(t[1].trend).toBe(80.1);
    // Ten days later the new weigh-in pulls much harder than one day would.
    expect(t[2].trend).toBeLessThan(79.2);
    expect(t[2].trend).toBeGreaterThan(78);
  });

  it("moves maintenance at most 200 kcal per automatic update", () => {
    expect(autoStep(undefined, 2600)).toBe(2600);
    expect(autoStep(2200, 2600)).toBe(2400);
    expect(autoStep(2500, 2420)).toBe(2420);
  });

  it("says whether the trend is on pace for the goal", () => {
    const fmt = (kg: number) => `${kg.toFixed(1)} kg`;
    expect(paceNote(-0.45, -0.5, fmt)).toMatch(/On pace/);
    expect(paceNote(-0.1, -0.5, fmt)).toMatch(/Behind plan/);
    expect(paceNote(0.2, -0.5, fmt)).toMatch(/Behind plan/);
    expect(paceNote(-1, -0.5, fmt)).toMatch(/Faster than planned/);
    expect(paceNote(0.05, 0, fmt)).toMatch(/holding steady/);
  });
});

describe("last session", () => {
  const w = (date: string, name: string, sets: { reps: number; weight: number; durationSec?: number }[]) =>
    ({ id: date + name, date, startedAt: 0, durationSec: 1, volume: 0, exercises: [{ id: "e", name, sets: sets.map((s) => ({ ...s, done: true })) }] }) as never;
  it("gives the newest session's sets under any name of the lift", () => {
    const list = [w("2026-12-10", "Barbell Bench Press - Medium Grip", [{ reps: 8, weight: 60 }]), w("2026-12-03", "Bench press", [{ reps: 8, weight: 50 }]), w("2026-12-12", "Squat", [{ reps: 5, weight: 90 }])];
    expect(lastSession("Bench press", list)).toMatchObject([{ reps: 8, weight: 60 }]);
    expect(lastSession("Deadlift", list)).toEqual([]);
  });
  it("includes timed sets", () => {
    expect(lastSession("Plank", [w("2026-12-10", "Plank", [{ reps: 0, weight: 0, durationSec: 45 }])])[0].durationSec).toBe(45);
  });
});
