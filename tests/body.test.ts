import { describe, expect, it } from "vitest";

import { navyBodyFat, tapeHistory, waistToHeight } from "@/lib/body";
import { cycleInfo } from "@/lib/cycle";
import { addDays, dateKey, fromKey } from "@/lib/date";
import { cleanExtra } from "@/lib/health-hub";
import type { DayLog } from "@/lib/store";

const today = "2026-12-04";
const ago = (n: number) => dateKey(addDays(fromKey(today), -n));

describe("tape measurements", () => {
  it("gives the latest waist and its change over about a month", () => {
    const days: Record<string, DayLog> = { [ago(40)]: { waist: 90 }, [ago(31)]: { waist: 89 }, [ago(10)]: { waist: 87.5 }, [ago(0)]: { waist: 86.2 } };
    const h = tapeHistory(days, "waist")!;
    expect(h.latest.value).toBe(86.2);
    expect(h.before?.date).toBe(ago(31));
    expect(h.change).toBe(-2.8);
    expect(tapeHistory({}, "waist")).toBeNull();
  });

  it("rates waist-to-height and estimates body fat", () => {
    expect(waistToHeight(80, 176)?.good).toBe(true);
    expect(waistToHeight(100, 170)?.label).toBe("Above the healthy range");
    // Navy method, a typical man: 176 cm, waist 85, neck 38 → about 17%.
    expect(navyBodyFat("male", 176, 85, 38)).toBeCloseTo(16.8, 1);
    expect(navyBodyFat("female", 165, 75, 33, 98)).toBeCloseTo(28.5, 0);
    expect(navyBodyFat("male", 176, 30, 38)).toBeNull();
  });

  it("drops measurements nobody has", () => {
    expect(cleanExtra({ waist: 82.46, arm: 500, period: 2, bodyFat: 1 })).toEqual({ waist: 82.5, period: 2 });
  });
});

describe("cycle", () => {
  const withPeriods = (startsAgo: number[], len = 5) => {
    const days: Record<string, DayLog> = {};
    for (const s of startsAgo) for (let i = 0; i < len; i++) days[ago(s - i)] = { period: 2 };
    return days;
  };

  it("needs at least one period", () => {
    expect(cycleInfo({}, today)).toMatchObject({ day: null, cycleLength: 28, phase: null });
  });

  it("learns the cycle length and predicts the next period", () => {
    const c = cycleInfo(withPeriods([70, 40, 10]), today);
    expect(c.starts).toEqual([ago(70), ago(40), ago(10)]);
    expect(c.cycleLength).toBe(30);
    expect(c.periodLength).toBe(5);
    expect(c.day).toBe(11);
    expect(c.daysToNext).toBe(20);
    expect(c.fertile?.ovulation).toBe(ago(-6));
    expect(c.phase).toBe("follicular");
  });

  it("knows a period day and ignores one skipped day inside a period", () => {
    const days = withPeriods([2], 3);
    delete days[ago(1)];
    days[ago(0)] = { period: 1 };
    const c = cycleInfo(days, today);
    expect(c.starts).toEqual([ago(2)]);
    expect(c.onPeriod).toBe(true);
    expect(c.phase).toBe("period");
  });
});
