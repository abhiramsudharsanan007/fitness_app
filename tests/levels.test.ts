import { describe, expect, it } from "vitest";

import { levelFor, pointsByDay, pointsForLevel, totalPoints } from "@/lib/levels";

const D = "2026-12-14";
const points = (x: Partial<Parameters<typeof pointsByDay>[0]>) => totalPoints(pointsByDay({ meals: [], days: {}, workouts: [], ...x }));

describe("consistency levels", () => {
  it("counts each kind of logging once a day", () => {
    expect(points({ meals: [{ date: D }] })).toBe(10);
    expect(points({ meals: [{ date: D }, { date: D }, { date: D }] })).toBe(10);
    expect(points({ workouts: [{ date: D }], days: { [D]: { activeMinutes: 40 } } })).toBe(20);
    expect(points({ meals: [{ date: D }], workouts: [{ date: D }], days: { [D]: { waterMl: 250, mood: 4, sleepHours: 7.5, habits: ["a"] } } })).toBe(55);
  });
  it("gives the sleep bonus from 7 hours, and nothing for steps, weight or empty days", () => {
    expect(points({ days: { [D]: { sleepHours: 6.5 } } })).toBe(5);
    expect(points({ days: { [D]: { sleepHours: 7 } } })).toBe(10);
    expect(points({ days: { [D]: { steps: 20000 }, "2026-12-15": {} } })).toBe(0);
  });
  it("moves up in growing steps", () => {
    expect([1, 2, 3, 4, 5].map(pointsForLevel)).toEqual([0, 100, 300, 600, 1000]);
    expect(levelFor(0)).toMatchObject({ level: 1, name: "Getting started", toNext: 100, progress: 0 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toMatchObject({ level: 2, progress: 0 });
    expect(levelFor(200)).toMatchObject({ level: 2, toNext: 100, progress: 0.5 });
    expect(levelFor(1000)).toMatchObject({ level: 5, name: "Steady" });
  });
});
