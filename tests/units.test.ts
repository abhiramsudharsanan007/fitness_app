import { describe, expect, it } from "vitest";

import { hoursBetween, parseTime } from "@/lib/date";
import { formatWeight, fromKg, toKg } from "@/lib/units";

describe("weight units", () => {
  it("shows kg as pounds and back", () => {
    expect(fromKg(70, "lb")).toBeCloseTo(154.32, 1);
    expect(toKg(154.3, "lb")).toBe(70);
    expect(toKg(72.44, "kg")).toBe(72.4);
    expect(formatWeight(70, "kg")).toBe("70 kg");
  });
});

describe("bed and wake times", () => {
  it("reads loose time formats", () => {
    expect(parseTime("2315")).toBe("23:15");
    expect(parseTime("6:45")).toBe("06:45");
    expect(parseTime("23.15")).toBe("23:15");
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime("soon")).toBeNull();
  });

  it("counts hours across midnight", () => {
    expect(hoursBetween("23:15", "06:45")).toBe(7.5);
    expect(hoursBetween("01:00", "08:10")).toBe(7.25);
  });
});
