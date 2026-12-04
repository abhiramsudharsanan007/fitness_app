import { describe, expect, it } from "vitest";

import { addDays, dateKey, fromKey } from "@/lib/date";
import { dailyInsight, InsightInput } from "@/lib/insight";
import type { FoodEntry } from "@/lib/store";

const today = "2026-12-04";
const targets = { kcal: 2400, protein: 150, carbs: 280, fat: 75, waterMl: 2500, steps: 9000, sleepHours: 8, activeMinutes: 30 };
const meal = (date: string, kcal: number, protein: number, id = `${date}-${kcal}`): FoodEntry => ({
  id,
  date,
  time: "08:00",
  meal: "breakfast",
  name: `Meal ${id}`,
  items: [],
  kcal,
  protein,
  carbs: 0,
  fat: 0,
});
const base = (patch: Partial<InsightInput> = {}): InsightInput => ({ today, hour: 10, meals: [], days: {}, workouts: [], weights: [], targets, prefs: null, ...patch });

describe("daily insight", () => {
  it("celebrates a day with every ring closed", () => {
    const i = dailyInsight(
      base({ meals: [meal(today, 2000, 160)], days: { [today]: { steps: 10000, activeMinutes: 40 } }, hour: 20 }),
    );
    expect(i?.key).toBe("rings");
  });

  it("suggests a meal when protein is short late in the day", () => {
    const i = dailyInsight(base({ hour: 18, meals: [meal(today, 900, 40)], days: { [today]: { waterMl: 2000 } } }));
    expect(i?.key).toBe("protein");
    expect(i?.title).toBe("110 g of protein to go");
    expect(i?.body).toMatch(/would close most of it/);
    expect(i?.action?.to).toBe("/food");
  });

  it("nudges a walk when the step goal is in reach in the evening", () => {
    const i = dailyInsight(base({ hour: 19, days: { [today]: { steps: 7000, waterMl: 2000 } } }));
    expect(i?.key).toBe("steps");
    expect(i?.body).toBe("A 20-minute walk closes your Move ring.");
  });

  it("reminds about water in the afternoon", () => {
    const i = dailyInsight(base({ hour: 14 }));
    expect(i?.key).toBe("water");
    expect(i?.title).toBe("No water logged yet today");
    expect(i?.action?.log).toBe("water");
  });

  it("notices a short night in the morning", () => {
    const i = dailyInsight(base({ hour: 8, days: { [today]: { sleepHours: 5.5 } } }));
    expect(i?.key).toBe("sleep");
  });

  it("counts a logging streak that today hasn't broken yet", () => {
    const meals = [1, 2, 3, 4].map((n) => meal(dateKey(addDays(fromKey(today), -n)), 500, 20));
    const i = dailyInsight(base({ hour: 9, meals }));
    expect(i?.key).toBe("streak");
    expect(i?.title).toBe("4-day logging streak");
    expect(i?.action?.label).toBe("Log a meal");
  });

  it("stays quiet when there's nothing useful to say", () => {
    expect(dailyInsight(base({ hour: 9 }))).toBeNull();
  });
});
