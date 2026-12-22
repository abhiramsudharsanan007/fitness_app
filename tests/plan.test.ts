import { startReps } from "@/lib/plan";
import { describe, expect, it } from "vitest";

import {
  cleanPlan,
  dayStatus,
  EMPTY_PLAN,
  planKey,
  isWorkout,
  planFor,
  prunePlan,
  sessionToStart,
  setDay,
  suggestWeek,
  toggleDone,
  TrainingPlan,
  weekAdherence,
  weekdayOf,
  weekDates,
} from "@/lib/plan";

// 2026-12-07 is a Monday.
const MON = "2026-12-07";
const WED = "2026-12-09";
const legs = { title: "Legs", exercises: [{ name: "Barbell back squat", sets: 3, reps: "5" }, { name: "Romanian deadlift", sets: 3, reps: "8" }] };
const workout = (date: string, names: string[]) => ({ date, exercises: names.map((name) => ({ name, sets: [{ done: true }] })) });

describe("dates", () => {
  it("knows weekdays and weeks", () => {
    expect(weekdayOf(MON)).toBe(0);
    expect(weekdayOf("2026-12-13")).toBe(6);
    expect(weekDates(WED)[0]).toBe(MON);
    expect(weekDates(WED)).toHaveLength(7);
  });
});

describe("planFor and setDay", () => {
  it("uses the week's plan, and a one-off change wins for its date", () => {
    let p: TrainingPlan = setDay(EMPTY_PLAN, MON, legs, "week");
    expect(planFor(p, MON)).toEqual(legs);
    expect(planFor(p, "2026-12-14")).toEqual(legs);
    p = setDay(p, "2026-12-14", { rest: true }, "date");
    expect(planFor(p, "2026-12-14")).toEqual({ rest: true });
    expect(planFor(p, MON)).toEqual(legs);
    expect(planFor(p, WED)).toBeNull();
  });
  it("a weekly change clears a one-off on that date", () => {
    let p = setDay(EMPTY_PLAN, MON, { rest: true }, "date");
    p = setDay(p, MON, legs, "week");
    expect(planFor(p, MON)).toEqual(legs);
  });
});

describe("status", () => {
  const p = setDay(EMPTY_PLAN, MON, legs, "week");
  it("ticks from a finished workout", () => {
    expect(dayStatus(p, MON, WED, [workout(MON, ["Barbell back squat", "Romanian deadlift"])]).status).toBe("done");
    expect(dayStatus(p, MON, WED, [workout(MON, ["barbell back squat"])])).toEqual({ status: "partial", done: 1, total: 2 });
  });
  it("ticks by hand", () => {
    const t = toggleDone(toggleDone(p, MON, "Barbell back squat"), MON, "Romanian deadlift");
    expect(dayStatus(t, MON, WED, []).status).toBe("done");
    // Ticks are saved as the movement's key (lib/plan planKey).
    expect(toggleDone(t, MON, "Romanian deadlift").done[MON]).toEqual([planKey("Barbell back squat")]);
  });
  it("marks a workout on an unplanned or rest day as extra, outside the score", () => {
    const withRest = setDay(p, WED, { rest: true }, "week");
    expect(dayStatus(withRest, WED, WED, [workout(WED, ["Plank"])]).status).toBe("extra");
    expect(dayStatus(p, "2026-12-08", WED, [workout("2026-12-08", ["Plank"])]).status).toBe("extra");
    expect(weekAdherence(withRest, "2026-12-10", [workout(MON, ["Barbell back squat", "Romanian deadlift"]), workout(WED, ["Plank"])])).toEqual({ planned: 1, score: 1, pct: 100 });
  });
  it("knows missed, today and upcoming", () => {
    expect(dayStatus(p, MON, WED, []).status).toBe("missed");
    expect(dayStatus(p, MON, MON, []).status).toBe("today");
    expect(dayStatus(p, "2026-12-14", WED, []).status).toBe("upcoming");
    expect(dayStatus(p, WED, WED, []).status).toBe("none");
  });
  it("scores the week so far", () => {
    const week = setDay(setDay(p, WED, legs, "week"), "2026-12-08", { rest: true }, "week");
    const a = weekAdherence(week, "2026-12-10", [workout(MON, ["Barbell back squat"])]);
    // Monday half done, Wednesday missed, Tuesday rest.
    expect(a).toEqual({ planned: 2, score: 0.5, pct: 25 });
  });
});

describe("suggestWeek", () => {
  it("spreads the days and fills the rest with rest days", () => {
    const p = suggestWeek({ goal: "muscular", days: 4, equipment: "gym", experience: "some" });
    const days = Object.values(p.week);
    expect(days).toHaveLength(7);
    expect(days.filter(isWorkout)).toHaveLength(4);
    expect(p.week[0] && isWorkout(p.week[0]) && p.week[0].title).toBe("Upper body");
    expect(p.source).toBe("suggested");
  });
  it("uses the equipment and the goal's reps", () => {
    const home = suggestWeek({ goal: "strong", days: 3, equipment: "none", experience: "some" });
    const mon = home.week[0];
    expect(isWorkout(mon) && mon.exercises[0].name).toBe("Bodyweight squat");
    const gym = suggestWeek({ goal: "strong", days: 3, equipment: "gym", experience: "years" });
    const g = gym.week[0];
    expect(isWorkout(g) && g.exercises[0]).toEqual({ name: "Barbell back squat", sets: 4, reps: "4–6" });
  });
  it("adds conditioning for lean goals and keeps new lifters' sessions short", () => {
    const p = suggestWeek({ goal: "lean", days: 3, equipment: "dumbbells", experience: "new" });
    const mon = p.week[0];
    expect(isWorkout(mon) && mon.exercises.some((e) => e.name === "Brisk walk")).toBe(true);
    expect(isWorkout(mon) && mon.exercises.length).toBeLessThanOrEqual(5);
    expect(isWorkout(mon) && Math.max(...mon.exercises.map((e) => e.sets))).toBeLessThanOrEqual(3);
  });
  it("keeps the days between 2 and 6", () => {
    expect(Object.values(suggestWeek({ goal: "athletic", days: 9, equipment: "gym", experience: "some" }).week).filter(isWorkout)).toHaveLength(6);
    expect(Object.values(suggestWeek({ goal: "athletic", days: 1, equipment: "gym", experience: "some" }).week).filter(isWorkout)).toHaveLength(2);
  });
});

describe("cleanPlan and prunePlan", () => {
  it("keeps good data and drops junk", () => {
    const p = cleanPlan({
      week: { 0: legs, 1: { rest: true }, 2: { title: 5 }, 9: legs },
      dates: { [MON]: { rest: true }, nope: legs },
      done: { [MON]: ["a", 5] },
      source: "coach",
    });
    expect(Object.keys(p.week)).toEqual(["0", "1"]);
    expect(Object.keys(p.dates)).toEqual([MON]);
    expect(p.done[MON]).toEqual(["a"]);
    expect(p.source).toBe("coach");
    expect(cleanPlan(null)).toEqual(EMPTY_PLAN);
  });
  it("drops old one-off days and ticks", () => {
    const p = prunePlan({ ...EMPTY_PLAN, dates: { "2026-01-01": { rest: true }, [MON]: { rest: true } }, done: { "2026-01-01": ["x"] } }, WED);
    expect(Object.keys(p.dates)).toEqual([MON]);
    expect(p.done).toEqual({});
  });
});

describe("sessionToStart", () => {
  it("offers today's unfinished session, without what's already done", () => {
    const p = setDay(EMPTY_PLAN, MON, legs, "week");
    expect(sessionToStart(EMPTY_PLAN, MON, [])).toBeNull();
    expect(sessionToStart(p, MON, [])).toMatchObject({ title: "Legs", total: 2 });
    const half = sessionToStart(p, MON, [workout(MON, ["Squat"])]);
    expect(half?.exercises.map((e) => e.name)).toEqual(["Romanian deadlift"]);
    expect(sessionToStart(p, MON, [workout(MON, ["Squat", "Romanian deadlift"])])).toBeNull();
    expect(sessionToStart(setDay(p, MON, { rest: true }, "date"), MON, [])).toBeNull();
  });
});

describe("starting a planned set", () => {
  it("lets the coach fill an open range, and keeps a set number", () => {
    expect(startReps("6–10", 11)).toBe(11);
    expect(startReps("6-10")).toBe(6);
    expect(startReps("10", 12)).toBe(10);
  });
});
