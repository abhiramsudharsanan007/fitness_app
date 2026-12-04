import { describe, expect, it } from "vitest";

import { cleanPhysique, estimateBodyFat, ffmi, nearestLevel, phaseGoal, planPhysique, PlanInput } from "@/lib/physique";

const man: PlanInput = { sex: "male", age: 30, heightCm: 178, weightKg: 85, bodyFat: 25, goal: "athletic", pace: "steady", experience: "some" };
const woman: PlanInput = { sex: "female", age: 28, heightCm: 165, weightKg: 62, bodyFat: 28, goal: "toned", pace: "steady", experience: "new" };

describe("estimateBodyFat", () => {
  it("uses BMI, age and sex", () => {
    // BMI 26.8, 30, male → 1.2*26.8 + 6.9 - 10.8 - 5.4 ≈ 22.9
    expect(estimateBodyFat("male", 30, 85, 178)).toBe(23);
    expect(estimateBodyFat("female", 30, 85, 178)).toBe(34);
    expect(estimateBodyFat("male", 0, 85, 178)).toBeNull();
  });
  it("snaps to the nearest figure", () => {
    expect(nearestLevel("male", 23)).toBe(25);
    expect(nearestLevel("female", 30)).toBe(28);
  });
});

describe("planPhysique", () => {
  it("loses fat first when well above the target, then builds muscle", () => {
    const p = planPhysique(man);
    expect(p.phases.map((x) => x.kind)).toEqual(["cut", "gain"]);
    const cut = p.phases[0];
    expect(cut.toKg).toBeLessThan(85);
    expect(cut.bfEnd).toBeGreaterThanOrEqual(12);
    expect(cut.bfEnd).toBeLessThanOrEqual(15);
    // 0.75% a week of 85 kg ≈ 0.64 kg; ~11 kg to lose → ~17 weeks
    expect(cut.weeks).toBeGreaterThan(12);
    expect(cut.weeks).toBeLessThan(24);
    expect(p.phases[1].toKg).toBeGreaterThan(cut.toKg);
    // The goal range sits around today's lean mass + some muscle at 12–15%.
    expect(p.target.low).toBeLessThan(p.target.high);
    expect(p.leanTarget).toBeGreaterThan(p.leanNow);
  });

  it("goes faster at a faster pace", () => {
    const slow = planPhysique({ ...man, pace: "gentle" }).phases[0].weeks;
    const fast = planPhysique({ ...man, pace: "faster" }).phases[0].weeks;
    expect(fast).toBeLessThan(slow);
  });

  it("lets new lifters near the target recompose", () => {
    const p = planPhysique(woman);
    expect(p.phases[0].kind).toBe("recomp");
  });

  it("builds muscle straight away when already lean", () => {
    const p = planPhysique({ ...man, weightKg: 70, bodyFat: 12, goal: "muscular" });
    expect(p.phases[0].kind).toBe("gain");
  });

  it("keeps it when already in range", () => {
    const p = planPhysique({ ...man, weightKg: 75, bodyFat: 11, goal: "lean" });
    expect(p.phases.map((x) => x.kind)).toEqual(["maintain"]);
  });

  it("never plans fat loss for someone underweight", () => {
    const p = planPhysique({ ...woman, weightKg: 45, bodyFat: 25, goal: "lean" });
    expect(p.phases.some((x) => x.kind === "cut")).toBe(false);
    expect(p.target.low).toBeGreaterThanOrEqual(r(18.5 * 1.65 * 1.65));
  });

  it("keeps the goal at or above a healthy minimum weight", () => {
    const p = planPhysique({ ...woman, heightCm: 175, weightKg: 56, bodyFat: 30, goal: "lean" });
    expect(p.target.low).toBeGreaterThanOrEqual(r(18.5 * 1.75 * 1.75));
  });

  it("caps muscle at the natural ceiling", () => {
    const big = planPhysique({ ...man, weightKg: 100, bodyFat: 12, goal: "muscular", experience: "years" });
    // Already past the ceiling: no extra muscle is planned.
    expect(ffmi(big.leanTarget, 178)).toBeGreaterThan(25);
    expect(big.leanTarget).toBe(big.leanNow);
    const mid = planPhysique({ ...man, weightKg: 80, bodyFat: 12, goal: "muscular", experience: "years" });
    expect(ffmi(mid.leanTarget, 178)).toBeLessThanOrEqual(25.1);
    expect(big.notes.join(" ")).toMatch(/natural limit/);
  });

  it("keeps a gentle pace for under-18s", () => {
    const teen = planPhysique({ ...man, age: 16, pace: "faster" });
    const gentle = planPhysique({ ...man, age: 16, pace: "gentle" });
    expect(teen.phases[0].weeks).toBe(gentle.phases[0].weeks);
    expect(teen.notes.length).toBeGreaterThan(0);
  });

  it("aims for a healthy body fat for the healthier goal, and a healthy BMI when underweight", () => {
    const p = planPhysique({ ...man, weightKg: 100, bodyFat: 32, goal: "healthy" });
    expect(p.phases[0].kind).toBe("cut");
    expect(p.phases[0].bfEnd).toBeLessThanOrEqual(22);
    const thin = planPhysique({ ...woman, weightKg: 46, bodyFat: 22, goal: "healthy" });
    expect(thin.phases[0].kind).toBe("gain");
    expect(thin.target.low).toBeGreaterThanOrEqual(r(18.5 * 1.65 * 1.65));
  });
});

describe("phaseGoal", () => {
  it("turns a phase into the profile goal", () => {
    const cut = planPhysique(man).phases[0];
    expect(phaseGoal(cut)).toEqual({ goalWeight: cut.toKg, goalDays: cut.weeks * 7 });
    const recomp = planPhysique(woman).phases[0];
    const g = phaseGoal(recomp);
    expect(g.goalWeight).toBeLessThan(recomp.fromKg);
    // ~200 kcal under maintenance a day
    expect(Math.round(((recomp.fromKg - g.goalWeight) * 7700) / g.goalDays)).toBeGreaterThan(180);
  });
});

describe("cleanPhysique", () => {
  it("keeps good values and drops bad ones", () => {
    expect(cleanPhysique({ goal: "lean", bodyFat: 20, bfSource: "picked", experience: "new", pace: "steady", setOn: "2026-12-04" })).toEqual({
      goal: "lean",
      bodyFat: 20,
      bfSource: "picked",
      experience: "new",
      pace: "steady",
      setOn: "2026-12-04",
    });
    expect(cleanPhysique({ goal: "huge", bodyFat: 20 })).toBeUndefined();
    expect(cleanPhysique({ goal: "lean", bodyFat: 90 })).toBeUndefined();
    expect(cleanPhysique({ goal: "lean", bodyFat: 20, pace: "x" })?.pace).toBe("steady");
  });
});

const r = (n: number) => Math.round(n * 10) / 10 - 0.1;
