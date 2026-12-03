import { describe, expect, it } from "vitest";

import { detectKind, parseSamsungFiles } from "@/lib/importers/samsung";

// Samsung CSVs: a metadata line, then the header, then rows. Times are UTC
// with a separate offset column.
const csv = (meta: string, header: string, ...rows: string[]) => [meta, header, ...rows].join("\n");

describe("detectKind", () => {
  it.each([
    ["com.samsung.shealth.step_daily_trend.20240626.csv", "steps"],
    ["com.samsung.shealth.tracker.pedometer_day_summary.20240626.csv", "steps"],
    ["com.samsung.shealth.tracker.pedometer_step_count.20240626.csv", "steps"],
    ["com.samsung.shealth.sleep.20240626.csv", "sleep"],
    ["com.samsung.health.sleep_combined.20240626.csv", "sleep"],
    ["com.samsung.health.weight.20240626.csv", "weight"],
    ["com.samsung.shealth.exercise.20240626.csv", "exercise"],
    ["com.samsung.health.water_intake.20240626.csv", "water"],
    ["export/folder/com.samsung.health.weight.20240626.csv", "weight"],
  ])("%s → %s", (name, kind) => {
    expect(detectKind(name)).toBe(kind);
  });

  it("ignores files it doesn't use", () => {
    expect(detectKind("com.samsung.health.sleep_stage.20240626.csv")).toBeNull();
    expect(detectKind("com.samsung.health.weight.20240626.json")).toBeNull();
  });
});

describe("parseSamsungFiles", () => {
  it("prefers the all-devices step row, else the largest", () => {
    const r = parseSamsungFiles([
      {
        name: "com.samsung.shealth.step_daily_trend.1.csv",
        text: csv(
          "com.samsung.shealth.step_daily_trend,1,1",
          "day_time,count,source_type",
          "1719360000000,4000,0",
          "1719360000000,9000,-2",
          "1719446400000,3000,0",
          "1719446400000,5000,1",
        ),
      },
    ]);
    expect(r.days["2024-06-26"].steps).toBe(9000);
    expect(r.days["2024-06-27"].steps).toBe(5000);
    expect(r.files).toEqual([{ name: "com.samsung.shealth.step_daily_trend.1.csv", kind: "steps", rows: 4 }]);
  });

  it("adds up walking sessions only for days without a daily total", () => {
    const r = parseSamsungFiles([
      { name: "com.samsung.shealth.step_daily_trend.1.csv", text: csv("m", "day_time,count", "1719360000000,9000") },
      {
        name: "com.samsung.shealth.tracker.pedometer_step_count.1.csv",
        text: csv(
          "m",
          "start_time,count,time_offset",
          "2024-06-26 04:00:00.000,500,UTC+0530",
          "2024-06-27 04:00:00.000,1200,UTC+0530",
          "2024-06-27 10:00:00.000,800,UTC+0530",
        ),
      },
    ]);
    expect(r.days["2024-06-26"].steps).toBe(9000);
    expect(r.days["2024-06-27"].steps).toBe(2000);
  });

  it("files a night's sleep under the wake-up day, in local time", () => {
    // 23:00 → 06:30 in India is 17:30 → 01:00 UTC.
    const r = parseSamsungFiles([
      {
        name: "com.samsung.shealth.sleep.1.csv",
        text: csv("m", "com.samsung.health.sleep.start_time,com.samsung.health.sleep.end_time,com.samsung.health.sleep.time_offset", "2024-06-26 17:30:00.000,2024-06-27 01:00:00.000,UTC+0530"),
      },
    ]);
    expect(r.days["2024-06-27"].sleepHours).toBe(7.5);
    expect(r.days["2024-06-26"]).toBeUndefined();
  });

  it("does not count the same night twice when phone and watch overlap", () => {
    const r = parseSamsungFiles([
      {
        name: "com.samsung.shealth.sleep.1.csv",
        text: csv("m", "start_time,end_time", "1719439800000,1719466800000", "1719441600000,1719466800000"),
      },
    ]);
    // 1719439800000 → 1719466800000 is 7.5 h; the second span sits inside it.
    expect(Object.values(r.days)[0].sleepHours).toBe(7.5);
  });

  it("uses the duration when a sleep row has no end time", () => {
    const r = parseSamsungFiles([
      { name: "com.samsung.health.sleep_combined.1.csv", text: csv("m", "bedtime,sleep_duration", "1719439800000,420") },
    ]);
    expect(Object.values(r.days)[0].sleepHours).toBe(7);
  });

  it("reads epoch seconds, ISO and loose text dates", () => {
    const r = parseSamsungFiles([
      {
        name: "com.samsung.health.weight.1.csv",
        text: csv("m", "start_time,weight", "1719360000,70.24", "2024-06-27T08:00:00Z,70.0", "6/28/2024 8:00:00 AM,69.8"),
      },
    ]);
    expect(r.weights).toEqual([
      { date: "2024-06-26", kg: 70.2 },
      { date: "2024-06-27", kg: 70 },
      { date: "2024-06-28", kg: 69.8 },
    ]);
  });

  it("drops impossible weights", () => {
    const r = parseSamsungFiles([{ name: "com.samsung.health.weight.1.csv", text: csv("m", "start_time,weight", "1719360000000,5", "1719360000000,900") }]);
    expect(r.weights).toEqual([]);
  });

  it("totals exercise minutes and water per day", () => {
    const r = parseSamsungFiles([
      { name: "com.samsung.shealth.exercise.1.csv", text: csv("m", "start_time,duration", "1719381600000,1800000", "1719392400000,900000") },
      { name: "com.samsung.health.water_intake.1.csv", text: csv("m", "start_time,amount", "1719381600000,250", "1719392400000,500") },
    ]);
    expect(r.days["2024-06-26"]).toMatchObject({ activeMinutes: 45, waterMl: 750 });
  });

  it("handles quoted fields and a byte-order mark", () => {
    const r = parseSamsungFiles([{ name: "com.samsung.health.weight.1.csv", text: "﻿m\n\"start_time\",\"weight\",\"comment\"\n1719360000000,\"71.5\",\"after, gym\"" }]);
    expect(r.weights).toEqual([{ date: "2024-06-26", kg: 71.5 }]);
  });

  it("lists the columns of a sleep file it couldn't read, and skips unknown files", () => {
    const r = parseSamsungFiles([
      { name: "com.samsung.shealth.sleep.1.csv", text: csv("m", "start_time,quality", "1719439800000,80") },
      { name: "notes.csv", text: "a,b" },
    ]);
    expect(r.files).toEqual([{ name: "com.samsung.shealth.sleep.1.csv", kind: "sleep", rows: 0, columns: ["start_time", "quality"] }]);
    expect(r.skipped).toEqual(["notes.csv"]);
  });
});
