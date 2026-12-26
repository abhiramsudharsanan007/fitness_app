import { describe, expect, it } from "vitest";

import { exerciseKey, plainName } from "@/backend/lib/exercise-names";
import { guideFor } from "@/backend/lib/exercises";
import { suggestNext } from "@/lib/overload";
import { dayStatus, EMPTY_PLAN, toggleDone, type TrainingPlan } from "@/lib/plan";
import type { Workout } from "@/lib/store";

const workout = (date: string, name: string, weight: number): Workout =>
  ({
    id: date, date, startedAt: 0, durationMin: 45, exercises: [
      { id: "e", name, sets: [12, 12, 12].map((reps) => ({ reps, weight, done: true })) },
    ],
  }) as unknown as Workout;

describe("exercise names", () => {
  it("gives library and plain names of one lift the same key", () => {
    expect(exerciseKey("Barbell Bench Press - Medium Grip")).toBe(exerciseKey("Bench press"));
    expect(exerciseKey("Barbell back squat")).toBe(exerciseKey("Squat"));
    expect(exerciseKey("Standing Military Press")).toBe(exerciseKey("Overhead press"));
    expect(exerciseKey("Dumbbell bench press")).not.toBe(exerciseKey("Bench press"));
  });

  it("renames library picks only, never what the person typed", () => {
    expect(plainName("Barbell Bench Press - Medium Grip")).toBe("Bench press");
    expect(plainName("Bent Over Barbell Row")).toBe("Barbell row");
    expect(plainName("Barbell back squat")).toBe("Barbell back squat");
    expect(plainName("  My cable fly ")).toBe("My cable fly");
  });

  it("every plain name still finds its form guide", () => {
    for (const name of ["Bench press", "Squat", "Overhead press", "Lat pulldown", "Lateral raise", "Leg curl", "Hip thrust", "Bench dip"])
      expect(guideFor(name), name).not.toBeNull();
  });

  it("the lifting coach reads history logged under either name", () => {
    const history = [workout("2026-12-01", "Bench press", 60)];
    expect(suggestNext("Barbell Bench Press - Medium Grip", history)?.sets[0].weight).toBe(62.5);
  });

  it("a library-named workout ticks the planned exercise, and old ticks untick", () => {
    const plan: TrainingPlan = { ...EMPTY_PLAN, dates: { "2026-12-12": { title: "Upper", exercises: [{ name: "Bench press", sets: 3, reps: "8-12" }] } } };
    const done = dayStatus(plan, "2026-12-12", "2026-12-12", [workout("2026-12-12", "Barbell Bench Press - Medium Grip", 60)]);
    expect(done.status).toBe("done");
    const old = { ...plan, done: { "2026-12-12": ["bench press"] } };
    expect(toggleDone(old, "2026-12-12", "Bench press").done["2026-12-12"]).toBeUndefined();
  });
});
