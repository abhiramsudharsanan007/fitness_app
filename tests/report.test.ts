import { describe, expect, it } from "vitest";

import { demoData } from "@/lib/demo";
import { addDays, dateKey, fromKey } from "@/lib/date";
import { EMPTY_HEALTH } from "@/lib/health-hub";
import { buildReport } from "@/lib/report";
import type { DayLog } from "@/lib/store";
import { COVERED, arrangeTiles, defaultHidden, moveTile, phoneRows } from "@/lib/today-layout";

const today = "2026-12-04";
const ago = (n: number) => dateKey(addDays(fromKey(today), -n));
const targets = { kcal: 2400, protein: 150, carbs: 280, fat: 75, waterMl: 2500, steps: 9000, sleepHours: 8, activeMinutes: 30 };
const empty = { meals: [], weights: [], workouts: [], targets, health: EMPTY_HEALTH };

describe("doctor report", () => {
  it("averages vitals inside the range only", () => {
    const days: Record<string, DayLog> = {
      [ago(0)]: { bpSys: 120, bpDia: 80, restingHr: 60, glucose: 90, glucoseWhen: "fasting" },
      [ago(2)]: { bpSys: 130, bpDia: 84, restingHr: 64, glucose: 140, glucoseWhen: "after-meal", spo2: 97 },
      [ago(40)]: { bpSys: 180, bpDia: 110 },
    };
    const r = buildReport({ ...empty, today, days, range: 30 });
    expect(r.bp).toEqual({ avgSys: 125, avgDia: 82, minSys: 120, maxSys: 130, count: 2 });
    expect(r.restingHr).toEqual({ avg: 62, count: 2 });
    expect(r.fastingGlucose).toEqual({ avg: 90, count: 1 });
    expect(r.otherGlucose).toEqual({ avg: 140, count: 1 });
    expect(r.spo2).toEqual({ min: 97, count: 1 });
    expect(r.readings[0]).toMatchObject({ date: ago(0), bp: "120/80", glucose: "90 (fasting)" });
    expect(buildReport({ ...empty, today, days, range: 90 }).bp?.count).toBe(3);
  });

  it("counts medicine adherence on logged days", () => {
    const health = { ...EMPTY_HEALTH, meds: [{ id: "m1", name: "Metformin", dose: "500 mg" }] };
    const days: Record<string, DayLog> = { [ago(0)]: { meds: ["m1"] }, [ago(1)]: { steps: 4000 }, [ago(2)]: { meds: ["m1"] }, [ago(3)]: { meds: ["m1"] } };
    expect(buildReport({ ...empty, health, today, days }).meds[0]).toMatchObject({ name: "Metformin", takenPct: 75 });
  });

  it("says nothing it doesn't know", () => {
    const r = buildReport({ ...empty, today, days: {} });
    expect(r.bp).toBeNull();
    expect(r.weight).toBeNull();
    expect(r.readings).toEqual([]);
    expect(r.food.days).toBe(0);
  });

  it("reads the demo data without trouble", () => {
    const d = demoData(fromKey(today));
    const r = buildReport({ today, range: 30, ...d });
    expect(r.bp?.count).toBeGreaterThan(10);
    expect(r.meds.map((m) => m.name)).toEqual(["Vitamin D3", "Omega-3"]);
    expect(r.alerts).toEqual([]);
  });
});

describe("Today layout", () => {
  it("hides niche tiles until they're used", () => {
    const t = arrangeTiles(undefined, defaultHidden({ fasting: false, checkedIn: false }));
    expect(t.filter((x) => !x.shown).map((x) => x.key)).toEqual(["readiness", "food", "sleep", "water", "meds", "fasting", "cycle"]);
    expect(defaultHidden({ fasting: true, checkedIn: true, cycle: true, plan: false })).toEqual([...COVERED, "plan"]);
    // Steps are on the rings; without rings they keep their tile.
    expect(defaultHidden({ rings: true, fasting: true, checkedIn: true, cycle: true })).toEqual([...COVERED, "steps"]);
  });

  it("switches off what the checklist covers in older layouts, but not in newer ones", () => {
    const shown = (v?: number) => arrangeTiles({ order: [], hidden: ["mood"], v }, []).filter((x) => x.shown).map((x) => x.key);
    expect(shown()).toEqual(["activity", "readiness", "plan", "steps", "weight", "exercise", "fasting", "cycle"]);
    expect(shown(2)).toContain("water");
  });

  it("keeps a saved order and slots new tiles in", () => {
    const t = arrangeTiles({ order: ["mood", "steps", "gone"], hidden: ["steps"] }, []);
    expect(t[0]).toEqual({ key: "activity", shown: true });
    expect(t.map((x) => x.key).indexOf("mood")).toBeLessThan(t.map((x) => x.key).indexOf("steps"));
    expect(t.find((x) => x.key === "steps")?.shown).toBe(false);
    expect(t).toHaveLength(13);
  });

  it("moves a tile one place and stops at the ends", () => {
    expect(moveTile(["steps", "food", "mood"], "food", -1)).toEqual(["food", "steps", "mood"]);
    expect(moveTile(["steps", "food"], "steps", -1)).toEqual(["steps", "food"]);
  });
});

describe("phone rows on Today", () => {
  it("puts small tiles two to a row and gives the rest a row each", () => {
    expect(phoneRows(["steps", "food", "sleep", "exercise", "water", "weight", "mood"])).toEqual([["steps", "food"], ["sleep"], ["exercise"], ["water", "weight"], ["mood"]]);
    expect(phoneRows(["activity", "steps"])).toEqual([["activity"], ["steps"]]);
  });
});
