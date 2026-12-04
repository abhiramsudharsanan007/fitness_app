import { describe, expect, it } from "vitest";

import { DEFAULT_ACTIVE_MINUTES } from "@/lib/health";
import { changes, emptySnapshot, fromRows, merge, snapshotOf, Synced, toRows } from "@/lib/sync-rows";

const U = "user-1";
const base = (): Synced => ({
  profile: { name: "Abhi", sex: "male", age: 30, height: 175, weight: 72.34, goalWeight: 68, goalDays: 90, activityLevel: 1.55 },
  onboarded: true,
  targets: { kcal: 2200, protein: 130, carbs: 250, fat: 70, waterMl: 2500, steps: 8000, sleepHours: 8, activeMinutes: DEFAULT_ACTIVE_MINUTES },
  foodPrefs: { diet: "nonveg", meats: ["fish"], cuisines: ["south"], hidden: [] },
  favorites: ["idli"],
  routines: [],
  settings: { appearance: "dark" },
  weeklyReview: null,
  health: { meds: [{ id: "d3", name: "Vitamin D3", dose: "1000 IU" }], medical: { bloodGroup: "O+" }, fasting: { start: null, goalHours: 16, history: [] } },
  plan: { week: { 0: { title: "Legs", exercises: [{ name: "Squat", sets: 3, reps: "5" }] }, 6: { rest: true } }, dates: {}, done: { "2026-12-01": ["squat"] } },
  meals: [
    { id: "m1", date: "2026-12-01", time: "08:30", meal: "breakfast", name: "Idli", items: [], kcal: 300, protein: 10.04, carbs: 50, fat: 4, source: "search" },
    { id: "m2", date: "2026-12-01", time: "13:00", meal: "lunch", name: "Fish curry rice", items: [], kcal: 650, protein: 35, carbs: 70, fat: 18 },
  ],
  days: { "2026-12-01": { steps: 8123.6, waterMl: 2000 }, "2026-12-02": { sleepHours: 7.25, bpSys: 122, bpDia: 81, meds: ["d3"], restingHr: 400 } },
  daySources: { "2026-12-01": { steps: "Samsung Health" } },
  weights: [{ date: "2026-12-01", kg: 72.34 }, { date: "2026-12-02", kg: 5 }],
  workouts: [{ id: "w1", date: "2026-12-02", startedAt: Date.parse("2026-12-02T06:00:00Z"), durationSec: 3600, volume: 5400, exercises: [] }],
});

describe("rows", () => {
  it("round-trip without changing anything after the first rounding", () => {
    const once = fromRows(toRows(base(), U));
    const twice = fromRows(toRows({ ...base(), ...once } as Synced, U));
    expect(twice).toEqual(once);
    expect(once.weights).toEqual([{ date: "2026-12-01", kg: 72.3 }]);
    expect(once.days!["2026-12-01"]).toEqual({ steps: 8124, waterMl: 2000 });
    // Health readings travel too; an impossible heart rate doesn't.
    expect(once.days!["2026-12-02"]).toEqual({ sleepHours: 7.25, bpSys: 122, bpDia: 81, meds: ["d3"] });
    expect(once.health?.meds[0].name).toBe("Vitamin D3");
    expect(once.health?.medical.bloodGroup).toBe("O+");
    expect(once.daySources).toEqual({ "2026-12-01": { steps: "Samsung Health" } });
    expect(once.meals![0].protein).toBe(10);
    expect(once.workouts![0].startedAt).toBe(Date.parse("2026-12-02T06:00:00Z"));
  });

  it("keep values inside what the database accepts", () => {
    const s = base();
    s.meals[0] = { ...s.meals[0], kcal: 99999, meal: "brunch" as never, source: "fax" as never, time: "08:30:00" };
    s.profile.age = 400;
    const rows = toRows(s, U);
    expect(rows.meals.get("m1")).toMatchObject({ kcal: 20000, meal: "snack", source: null, time: "08:30" });
    expect(rows.profiles.get(U)).toMatchObject({ age: 120 });
    // An unbelievable weight stays on the device only.
    expect(rows.weights.has("2026-12-02")).toBe(false);
  });

  it("give the same fingerprint for the same data, whatever the key order", () => {
    const a = toRows(base(), U);
    const s = base();
    s.targets = Object.fromEntries(Object.entries(s.targets).reverse()) as Synced["targets"];
    expect(snapshotOf(toRows(s, U))).toEqual(snapshotOf(a));
  });
});

describe("changes", () => {
  it("uploads everything the first time, then only what changed", () => {
    const first = changes(toRows(base(), U), emptySnapshot());
    expect(first.meals.upsert).toHaveLength(2);
    expect(first.profiles.upsert).toHaveLength(1);

    const snap = snapshotOf(toRows(base(), U));
    const s = base();
    s.meals[1] = { ...s.meals[1], kcal: 700 };
    s.meals.splice(0, 1);
    const c = changes(toRows(s, U), snap);
    expect(c.meals.upsert.map((r) => r.id)).toEqual(["m2"]);
    expect(c.meals.remove).toEqual(["m1"]);
    expect(c.profiles.upsert).toHaveLength(0);
    expect(c.weights.upsert).toHaveLength(0);
  });

  it("never deletes the profile", () => {
    const snap = snapshotOf(toRows(base(), U));
    const rows = toRows(base(), U);
    rows.profiles.clear();
    expect(changes(rows, snap).profiles.remove).toEqual([]);
  });
});

describe("merge", () => {
  const server = toRows(base(), U);
  const snap = snapshotOf(server);

  it("brings in rows added and removed on another device", () => {
    const remote = toRows(base(), U);
    remote.meals.delete("m1");
    remote.meals.set("m9", { ...remote.meals.get("m2")!, id: "m9", name: "Dinner" });
    const out = fromRows(merge(remote, toRows(base(), U), snap));
    expect(out.meals!.map((m) => m.id).sort()).toEqual(["m2", "m9"]);
  });

  it("keeps local edits, additions and deletions that weren't uploaded yet", () => {
    const local = base();
    local.meals[1] = { ...local.meals[1], name: "Edited here" };
    local.meals.splice(0, 1);
    local.meals.push({ ...local.meals[0], id: "m3", name: "New here" });
    const out = fromRows(merge(server, toRows(local, U), snap));
    expect(out.meals!.map((m) => m.name).sort()).toEqual(["Edited here", "New here"]);
  });

  it("with no snapshot (a device's first sync) keeps both sides' rows", () => {
    const remote = toRows(base(), U);
    const local = base();
    local.meals = [{ ...local.meals[0], id: "old-device-meal" }];
    const out = fromRows(merge(remote, toRows(local, U), emptySnapshot()));
    expect(out.meals!.map((m) => m.id).sort()).toEqual(["m1", "m2", "old-device-meal"]);
  });
});
