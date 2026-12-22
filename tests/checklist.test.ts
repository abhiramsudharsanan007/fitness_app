import { describe, expect, it } from "vitest";

import { ChecklistInput, cleanChecklist, dayChecklist, dayScore, MAX_HABITS, toggleTick, withHabit } from "@/lib/checklist";
import { cleanExtra } from "@/lib/health-hub";
import { EMPTY_PLAN } from "@/lib/plan";

const TODAY = "2026-12-22"; // a Tuesday
const input = (over: Partial<ChecklistInput> = {}): ChecklistInput => ({
  settings: undefined,
  targets: { kcal: 2200, protein: 120, carbs: 250, fat: 70, waterMl: 2500, steps: 8000, sleepHours: 8, activeMinutes: 30, dailyDelta: 0, tdee: 2200 } as ChecklistInput["targets"],
  nutrition: true,
  plan: EMPTY_PLAN,
  meds: [],
  meals: [],
  days: {},
  workouts: [],
  today: TODAY,
  ...over,
});
const meal = (protein: number, date = TODAY) => ({ id: "m", date, time: "13:00", meal: "lunch", name: "x", items: [], kcal: 1, protein, carbs: 0, fat: 0 }) as unknown as ChecklistInput["meals"][number];
const keys = (x: ChecklistInput, date = TODAY) => dayChecklist(date, x).map((i) => i.key);

describe("the daily checklist", () => {
  it("ticks goals off from what's logged", () => {
    const items = dayChecklist(TODAY, input({ settings: { off: ["steps"] }, meals: [meal(70), meal(50), meal(99, "2026-12-21")], days: { [TODAY]: { waterMl: 1250, sleepHours: 7.5, activeMinutes: 10 } } }));
    expect(items.map((i) => [i.key, i.done])).toEqual([["training", false], ["protein", true], ["water", false], ["sleep", true]]);
    expect(items[2]).toMatchObject({ progress: 0.5, detail: "1.25 of 2.5 litres" });
    expect(dayScore(items)).toMatchObject({ done: 2, total: 4 });
  });

  it("asks for no training on rest days, and follows the plan otherwise", () => {
    const session = { title: "Push day", exercises: [{ name: "Bench press", sets: 3, reps: "10" }, { name: "Plank", sets: 3, reps: "30 s" }] };
    const plan = { ...EMPTY_PLAN, week: { 0: { rest: true as const }, 1: session }, done: { [TODAY]: ["bench press"] } } as unknown as ChecklistInput["plan"];
    expect(keys(input({ plan }), "2026-12-21")).not.toContain("training");
    expect(dayChecklist(TODAY, input({ plan }))[0]).toMatchObject({ label: "Push day", done: false, detail: "1 of 2 exercises", progress: 0.5 });
  });

  it("gives no protein goal without nutrition targets", () => {
    expect(keys(input({ settings: { off: ["steps"] }, nutrition: false }))).toEqual(["training", "water", "sleep"]);
  });

  it("counts habits from the day they were added, and medicines from the first one taken", () => {
    const x = input({
      settings: { off: ["training", "protein", "water", "sleep", "steps"], habits: [{ id: "h1", name: "Stretch", since: TODAY }] },
      meds: [{ id: "d3", name: "Vitamin D3" }],
      days: { [TODAY]: { habits: ["h1"] } },
    });
    expect(keys(x)).toEqual(["med-d3", "habit-h1"]);
    expect(dayScore(dayChecklist(TODAY, x))).toEqual({ done: 1, total: 2, progress: 0.5 });
    expect(keys(x, "2026-12-21")).toEqual([]);
    expect(dayScore([])).toEqual({ done: 0, total: 0, progress: 0 });
    expect(keys({ ...x, days: { "2026-12-20": { meds: ["d3"] } } }, "2026-12-21")).toEqual(["med-d3"]);
  });

  it("puts many medicines on one row", () => {
    const meds = ["a", "b", "c", "d"].map((id) => ({ id, name: id }));
    const items = dayChecklist(TODAY, input({ meds, days: { [TODAY]: { meds: ["a", "gone"] } } }));
    expect(items.filter((i) => i.kind === "meds")).toMatchObject([{ key: "meds", detail: "1 of 4 taken", progress: 0.25 }]);
  });
});

describe("checklist settings", () => {
  it("survives bad data", () => {
    expect(cleanChecklist(null)).toEqual({ off: ["protein", "steps"], habits: [] });
    expect(cleanChecklist({ off: ["water", "nope"], habits: [{ id: "a", name: " Read " }, { id: "a", name: "Twice" }, { id: "b", name: "" }, null] })).toEqual({ off: ["water"], habits: [{ id: "a", name: "Read", since: "" }] });
    expect(cleanChecklist({ off: [] }).off).toEqual([]);
  });

  it("adds habits, but not empty ones, repeats or too many", () => {
    const one = withHabit([], "  Read   10 pages ", "a", TODAY)!;
    expect(one).toEqual([{ id: "a", name: "Read 10 pages", since: TODAY }]);
    expect(withHabit(one, "read 10 PAGES", "b", TODAY)).toBeNull();
    expect(withHabit(one, "  ", "b", TODAY)).toBeNull();
    expect(withHabit(Array.from({ length: MAX_HABITS }, (_, i) => ({ id: `${i}`, name: `h${i}`, since: "" })), "New", "x", TODAY)).toBeNull();
  });

  it("ticks travel with the day when syncing", () => {
    expect(toggleTick(undefined, "a")).toEqual(["a"]);
    expect(toggleTick(["a"], "a")).toBeUndefined();
    expect(cleanExtra({ habits: ["a", 3, "b"] })).toEqual({ habits: ["a", "b"] });
    expect(cleanExtra({ habits: [] })).toEqual({});
  });
});
