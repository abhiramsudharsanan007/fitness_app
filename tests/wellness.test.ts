import { describe, expect, it } from "vitest";

import { addDays, dateKey, fromKey } from "@/lib/date";
import { bpCategory, cleanExtra, cleanHealth, glucoseCategory } from "@/lib/health-hub";
import type { DayLog, FoodEntry, Workout } from "@/lib/store";
import { alerts, findings, readiness, sleepStats } from "@/lib/wellness";

const today = "2026-12-04";
const ago = (n: number) => dateKey(addDays(fromKey(today), -n));
const targets = { kcal: 2400, protein: 150, carbs: 280, fat: 75, waterMl: 2500, steps: 9000, sleepHours: 8, activeMinutes: 30 };
const workout = (date: string): Workout => ({ id: date, date, startedAt: 0, durationSec: 3600, exercises: [], volume: 1000 });
const meal = (date: string, time: string, protein = 40): FoodEntry => ({ id: `${date}${time}`, date, time, meal: "dinner", name: "x", items: [], kcal: 600, protein, carbs: 0, fat: 0 });

describe("health readings", () => {
  it("labels blood pressure and glucose without diagnosing", () => {
    expect(bpCategory(118, 76).tone).toBe("good");
    expect(bpCategory(134, 78).label).toBe("High (stage 1 range)");
    expect(bpCategory(150, 95).tone).toBe("high");
    expect(glucoseCategory(110, "fasting").label).toBe("Above normal fasting");
    expect(glucoseCategory(110, "after-meal").tone).toBe("good");
  });

  it("keeps only believable values", () => {
    expect(cleanExtra({ bpSys: 120, bpDia: 80, restingHr: 999, glucoseWhen: "fasting", note: "  ok  ", meds: [] })).toEqual({ bpSys: 120, bpDia: 80, note: "ok" });
    const h = cleanHealth({ meds: [{ id: "a", name: " " }, { id: "b", name: "Metformin", dose: "500 mg" }], fasting: { goalHours: 500 } });
    expect(h.meds).toEqual([{ id: "b", name: "Metformin", dose: "500 mg", when: undefined }]);
    expect(h.fasting.goalHours).toBe(16);
  });
});

describe("sleep", () => {
  it("scores regular bedtimes high and counts sleep debt", () => {
    const days: Record<string, DayLog> = {};
    for (let i = 0; i < 7; i++) days[ago(i)] = { sleepHours: 7, bedTime: i % 2 ? "23:50" : "00:10", wakeTime: "07:00" };
    const s = sleepStats(days, today, 8);
    expect(s.consistency).toBeGreaterThan(85);
    expect(s.debt).toBe(7);
    const messy: Record<string, DayLog> = {};
    for (let i = 0; i < 7; i++) messy[ago(i)] = { sleepHours: 7, bedTime: i % 2 ? "22:00" : "02:00", wakeTime: i % 2 ? "06:00" : "10:00" };
    expect(sleepStats(messy, today, 8).consistency).toBeLessThan(10);
  });
});

describe("readiness", () => {
  it("waits for last night's sleep", () => {
    expect(readiness(today, {}, [], targets)).toBeNull();
  });

  it("is high after a full night with no soreness, low after a short one and hard training", () => {
    const good = readiness(today, { [today]: { sleepHours: 8, soreness: 1, stress: 1, mood: 5 } }, [], targets);
    expect(good?.band).toBe("push");
    const bad = readiness(today, { [today]: { sleepHours: 5, soreness: 5, stress: 4, mood: 2 } }, [workout(ago(1)), workout(ago(2))], targets);
    expect(bad?.band).toBe("easy");
    expect(bad?.factors[0].good).toBe(false);
  });
});

describe("what affects what", () => {
  it("finds that training days are followed by longer sleep", () => {
    const days: Record<string, DayLog> = {};
    const workouts: Workout[] = [];
    for (let i = 1; i <= 30; i++) {
      const trainedDay = i % 2 === 0;
      if (trainedDay) workouts.push(workout(ago(i)));
      // The night after a training day is longer.
      days[ago(i - 1)] = { ...days[ago(i - 1)], sleepHours: trainedDay ? 8 : 7 };
    }
    const f = findings(today, days, [], workouts, targets);
    expect(f[0].key).toBe("trained-sleep");
    expect(f[0].text).toBe("You sleep 60 min more after days you train.");
  });

  it("notices late dinners cost sleep", () => {
    const days: Record<string, DayLog> = {};
    const meals: FoodEntry[] = [];
    for (let i = 1; i <= 20; i++) {
      const late = i % 3 === 0;
      meals.push(meal(ago(i), late ? "22:15" : "19:30"));
      days[ago(i - 1)] = { sleepHours: late ? 6.5 : 7.5 };
    }
    expect(findings(today, days, meals, [], targets).some((f) => f.key === "late-sleep" && !f.better)).toBe(true);
  });

  it("says nothing without enough days", () => {
    expect(findings(today, { [ago(1)]: { mood: 5 } }, [], [workout(ago(1))], targets)).toEqual([]);
  });
});

describe("alerts", () => {
  it("flags a high blood pressure average and a rising resting heart rate", () => {
    const days: Record<string, DayLog> = {};
    for (let i = 0; i < 4; i++) days[ago(i)] = { bpSys: 138, bpDia: 88, restingHr: 70 };
    for (let i = 7; i < 20; i++) days[ago(i)] = { restingHr: 60 };
    const a = alerts(today, days, [], targets);
    expect(a.map((x) => x.key)).toEqual(expect.arrayContaining(["bp", "hr"]));
  });

  it("stays quiet when readings are normal", () => {
    const days: Record<string, DayLog> = {};
    for (let i = 0; i < 5; i++) days[ago(i)] = { bpSys: 115, bpDia: 75, sleepHours: 8 };
    expect(alerts(today, days, [], targets)).toEqual([]);
  });
});
