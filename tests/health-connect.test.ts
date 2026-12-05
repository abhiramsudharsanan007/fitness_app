import { describe, expect, it } from "vitest";

import { buildDays, dayRange, exerciseByDay, sleepByDay, syncDays, weightsByDay } from "../lib/health-connect-map";

// Local times, so the tests mean the same in any time zone.
const at = (d: string, t: string) => new Date(`${d}T${t}:00`).toISOString();

describe("Health Connect mapping", () => {
  it("reads 30 days the first time, then a few days back, and the month again daily", () => {
    const now = new Date(2026, 11, 4, 9, 0);
    const t = now.getTime();
    const first = syncDays(null, now);
    expect(first).toHaveLength(30);
    expect(first[first.length - 1]).toBe("2026-12-04");
    // A recent full read: short reads, at least 3 days.
    expect(syncDays(t - 10 * 60_000, now, t - 3_600_000)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(syncDays(t - 3.5 * 86_400_000, now, t - 3_600_000)[0]).toBe("2026-11-30");
    // Never a full read (older versions), a day-old one, or asked for: the whole month.
    expect(syncDays(t - 10 * 60_000, now)).toHaveLength(30);
    expect(syncDays(t - 10 * 60_000, now, t - 25 * 3_600_000)).toHaveLength(30);
    expect(syncDays(t - 10 * 60_000, now, t - 3_600_000, true)).toHaveLength(30);
  });

  it("covers a whole local day", () => {
    const r = dayRange("2026-12-04");
    expect(new Date(r.endTime).getTime() - new Date(r.startTime).getTime()).toBe(86_400_000);
    expect(new Date(r.startTime).getHours()).toBe(0);
  });

  it("files a night under the morning you woke, minus time awake", () => {
    const sleep = sleepByDay([
      {
        startTime: at("2026-12-03", "23:30"),
        endTime: at("2026-12-04", "07:00"),
        stages: [{ startTime: at("2026-12-04", "03:00"), endTime: at("2026-12-04", "03:30"), stage: 1 }],
        metadata: { dataOrigin: "com.sec.android.app.shealth" },
      },
    ]);
    expect(sleep["2026-12-04"]).toEqual({ sleepHours: 7, bedTime: "23:30", wakeTime: "07:00" });
  });

  it("takes the app with the most sleep instead of adding a phone and a watch together", () => {
    const night = (origin: string, end: string) => ({ startTime: at("2026-12-03", "23:00"), endTime: at("2026-12-04", end), metadata: { dataOrigin: origin } });
    const sleep = sleepByDay([night("samsung", "06:00"), night("fit", "06:30")]);
    expect(sleep["2026-12-04"].sleepHours).toBe(7.5);
  });

  it("adds a nap to the night from the same app", () => {
    const sleep = sleepByDay([
      { startTime: at("2026-12-03", "23:00"), endTime: at("2026-12-04", "06:00"), metadata: { dataOrigin: "s" } },
      { startTime: at("2026-12-04", "14:00"), endTime: at("2026-12-04", "14:30"), metadata: { dataOrigin: "s" } },
    ]);
    expect(sleep["2026-12-04"]).toMatchObject({ sleepHours: 7.5, bedTime: "23:00", wakeTime: "06:00" });
  });

  it("totals workout minutes per day", () => {
    const ex = exerciseByDay([
      { startTime: at("2026-12-04", "07:00"), endTime: at("2026-12-04", "07:45"), metadata: { dataOrigin: "s" } },
      { startTime: at("2026-12-04", "18:00"), endTime: at("2026-12-04", "18:20"), metadata: { dataOrigin: "s" } },
    ]);
    expect(ex).toEqual({ "2026-12-04": 65 });
  });

  it("keeps the last weigh-in of each day and drops impossible ones", () => {
    const w = weightsByDay([
      { time: at("2026-12-04", "07:00"), weight: { inKilograms: 72.34 } },
      { time: at("2026-12-04", "21:00"), weight: { inKilograms: 73.01 } },
      { time: at("2026-12-03", "07:00"), weight: { inKilograms: 5 } },
    ]);
    expect(w).toEqual([{ date: "2026-12-04", kg: 73 }]);
  });

  it("builds day logs and leaves out empty values", () => {
    const days = buildDays({
      steps: { "2026-12-04": 8123.6, "2026-12-03": 0 },
      waterMl: { "2026-12-04": 1730 },
      sleep: { "2026-12-04": { sleepHours: 7, bedTime: "23:30", wakeTime: "07:00" } },
      exercise: {},
    });
    expect(days).toEqual({ "2026-12-04": { steps: 8124, waterMl: 1750, sleepHours: 7, bedTime: "23:30", wakeTime: "07:00" } });
  });
});
