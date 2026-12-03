import { describe, expect, it } from "vitest";

import { addDays, dateKey, fromKey } from "@/lib/date";
import { bmi, bmiCategory, bmr, streak, tdee } from "@/lib/health";

describe("health maths", () => {
  it("BMI and its category", () => {
    expect(bmi(70, 175)).toBeCloseTo(22.86, 2);
    expect(bmi(70, 0)).toBe(0);
    expect(bmiCategory(17)).toBe("Underweight");
    expect(bmiCategory(22.9)).toBe("Healthy");
    expect(bmiCategory(27)).toBe("Overweight");
    expect(bmiCategory(31)).toBe("Obese");
    expect(bmiCategory(0)).toBe("—");
  });

  it("Mifflin-St Jeor BMR and TDEE", () => {
    expect(bmr(70, 175, 30, "male")).toBe(1649);
    expect(bmr(60, 165, 30, "female")).toBe(1320);
    expect(tdee(1649, 1.55)).toBe(2556);
  });

  it("a streak isn't broken by today not being logged yet", () => {
    const keys = ["d1", "d2", "d3", "d4", "today"];
    const active = new Set(["d2", "d3", "d4"]);
    expect(streak(keys, (k) => active.has(k))).toBe(3);
    active.add("today");
    expect(streak(keys, (k) => active.has(k))).toBe(4);
    expect(streak(keys, () => false)).toBe(0);
  });
});

describe("date keys", () => {
  it("use the local calendar day, not UTC", () => {
    // 1:00 am in India is still the previous day in UTC.
    expect(dateKey(new Date("2024-06-26T01:00:00+05:30"))).toBe("2024-06-26");
  });

  it("round-trip and cross month ends", () => {
    expect(dateKey(fromKey("2024-02-28"))).toBe("2024-02-28");
    expect(dateKey(addDays(fromKey("2024-02-28"), 1))).toBe("2024-02-29");
    expect(dateKey(addDays(fromKey("2024-12-31"), 1))).toBe("2025-01-01");
  });
});
