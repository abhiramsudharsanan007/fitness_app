import { describe, expect, it } from "vitest";

import { AppleHealthParser } from "@/lib/importers/apple";

const rec = (type: string, value: string, start: string, end = start, extra = "") =>
  `<Record type="${type}" sourceName="${extra || "iPhone"}" unit="${type.includes("BodyMass") ? "kg" : "count"}" value="${value}" startDate="${start}" endDate="${end}"/>`;

describe("AppleHealthParser", () => {
  it("takes the best source per day instead of adding iPhone and Watch together", () => {
    const p = new AppleHealthParser();
    p.push(
      [
        rec("HKQuantityTypeIdentifierStepCount", "3000", "2024-06-26 09:00:00 +0530", undefined, "iPhone"),
        rec("HKQuantityTypeIdentifierStepCount", "2000", "2024-06-26 18:00:00 +0530", undefined, "iPhone"),
        rec("HKQuantityTypeIdentifierStepCount", "6500", "2024-06-26 18:00:00 +0530", undefined, "Watch"),
      ].join("\n"),
    );
    expect(p.finish("export.xml").days["2024-06-26"].steps).toBe(6500);
  });

  it("works when a record is split across two chunks", () => {
    const p = new AppleHealthParser();
    const xml = rec("HKQuantityTypeIdentifierBodyMass", "72.34", "2024-06-26 08:00:00 +0530");
    p.push(`<HealthData>${xml.slice(0, 40)}`);
    p.push(`${xml.slice(40)}</HealthData>`);
    const r = p.finish("export.xml");
    expect(r.weights).toEqual([{ date: "2024-06-26", kg: 72.3 }]);
    expect(r.files).toEqual([{ name: "export.xml", kind: "weight", rows: 1 }]);
  });

  it("counts asleep time for the wake-up day, falling back to time in bed", () => {
    const p = new AppleHealthParser();
    p.push(
      [
        rec("HKCategoryTypeIdentifierSleepAnalysis", "HKCategoryValueSleepAnalysisAsleepCore", "2024-06-26 23:00:00 +0530", "2024-06-27 03:00:00 +0530"),
        rec("HKCategoryTypeIdentifierSleepAnalysis", "HKCategoryValueSleepAnalysisAsleepDeep", "2024-06-27 03:00:00 +0530", "2024-06-27 06:00:00 +0530"),
        rec("HKCategoryTypeIdentifierSleepAnalysis", "HKCategoryValueSleepAnalysisInBed", "2024-06-27 22:30:00 +0530", "2024-06-28 06:00:00 +0530"),
      ].join(""),
    );
    const days = p.finish("export.xml").days;
    expect(days["2024-06-27"].sleepHours).toBe(7);
    expect(days["2024-06-28"].sleepHours).toBe(7.5);
  });
});
