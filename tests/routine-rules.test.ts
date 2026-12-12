import { expect, test } from "vitest";

import { computeTargets, plannedSetSeconds } from "@/lib/health";
import { dueRules, type RoutineRule } from "@/lib/routine-rules";

test("a routine is due on a selected day after its time only while enabled", () => {
  const rule: RoutineRule = { id: "a", name: "Check in", days: [1], time: "08:30", action: "checkin", enabled: true };
  expect(dueRules([rule], new Date(2026, 11, 14, 8, 29))).toEqual([]);
  expect(dueRules([rule], new Date(2026, 11, 14, 8, 30))).toEqual([rule]);
  expect(dueRules([rule], new Date(2026, 11, 15, 8, 30))).toEqual([]);
  expect(dueRules([{ ...rule, enabled: false }], new Date(2026, 11, 14, 9))).toEqual([]);
});

test("planned timed sets keep seconds and rep ranges stay reps", () => {
  expect(plannedSetSeconds("30–45 s")).toBe(30);
  expect(plannedSetSeconds("20 min")).toBe(1200);
  expect(plannedSetSeconds("8–12")).toBeUndefined();
});

test("profiles for teens and profiles without measurements get no calorie or macro targets", () => {
  const profile = { age: 17, height: 175, weight: 72, sex: "male" as const, activityLevel: 1.55, goalWeight: 60, goalDays: 84 };
  expect(computeTargets(profile)).toMatchObject({ kcal: 0, protein: 0, dailyDelta: 0 });
  expect(computeTargets({ ...profile, age: 25, height: 0, weight: 0 }).kcal).toBe(0);
  expect(computeTargets({ ...profile, age: 25 }).kcal).toBeGreaterThan(0);
});
