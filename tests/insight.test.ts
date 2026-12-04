import { describe, expect, it } from "vitest";

import { addDays, dateKey, fromKey } from "@/lib/date";
import { dailyInsight, InsightInput, loggingStreak } from "@/lib/insight";
import type { FoodEntry, MealType, Workout } from "@/lib/store";
import { normaliseName, usualFor, usualMeals } from "@/lib/usual";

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
const daysAgo = (n: number) => dateKey(addDays(fromKey(today), -n));
const named = (date: string, name: string, type: MealType = "breakfast", kcal = 420): FoodEntry => ({ ...meal(date, kcal, 18, `${date}-${name}`), name, meal: type });
const workout = (date: string): Workout => ({ id: date, date, startedAt: 0, durationSec: 1800, exercises: [], volume: 0 });
/** Last night's sleep is logged, so the morning check-in stays out of the way. */
const slept = { sleepHours: 8 };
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
    const i = dailyInsight(base({ hour: 9, meals, days: { [today]: slept } }));
    expect(i?.key).toBe("streak");
    expect(i?.title).toBe("4-day logging streak");
    expect(i?.action?.label).toBe("Log a meal");
  });

  it("stays quiet when there's nothing useful to say", () => {
    expect(dailyInsight(base({ hour: 9, days: { [today]: slept } }))).toBeNull();
  });

  it("asks for a morning check-in before last night's sleep is logged", () => {
    const i = dailyInsight(base({ hour: 7 }));
    expect(i?.key).toBe("checkin-morning");
    expect(i?.action?.log).toBe("checkin");
  });

  it("offers the usual breakfast in one tap", () => {
    const meals = [1, 2, 4, 6].map((n) => named(daysAgo(n), "Poha with tea"));
    const i = dailyInsight(base({ hour: 8, meals, days: { [today]: slept } }));
    expect(i?.key).toBe("usual-breakfast");
    expect(i?.title).toBe("Your usual breakfast?");
    expect(i?.action?.usual?.entry.name).toBe("Poha with tea");
  });

  it("moves on to the next nudge when one is waved away", () => {
    const meals = [1, 2, 3].map((n) => named(daysAgo(n), "Poha with tea"));
    const i = dailyInsight(base({ hour: 8, meals, days: { [today]: slept }, skip: ["usual-breakfast"] }));
    expect(i?.key).toBe("streak");
  });

  it("notices when training has gone quiet", () => {
    const i = dailyInsight(base({ hour: 10, days: { [today]: slept }, workouts: [workout(daysAgo(9)), workout(daysAgo(5))] }));
    expect(i?.key).toBe("workout-gap");
    expect(i?.title).toBe("5 days since your last workout");
  });

  it("asks how the day went in the evening", () => {
    const i = dailyInsight(base({ hour: 21, days: { [today]: { ...slept, waterMl: 2500 } } }));
    expect(i?.key).toBe("checkin-evening");
  });
});

describe("usual meals", () => {
  it("needs three different days in the last two weeks", () => {
    const meals = [named(daysAgo(1), "Oats"), named(daysAgo(1), "Oats"), named(daysAgo(3), "Oats")];
    expect(usualMeals(meals, today)).toEqual([]);
    expect(usualMeals([...meals, named(daysAgo(20), "Oats")], today)).toEqual([]);
    expect(usualMeals([...meals, named(daysAgo(10), "oats!")], today)).toHaveLength(1);
  });

  it("keeps meal types apart and reuses the latest entry", () => {
    const meals = [named(daysAgo(5), "Dal rice", "lunch", 600), named(daysAgo(3), "Dal rice", "lunch", 650), named(daysAgo(1), "Dal Rice", "lunch", 640), named(daysAgo(2), "Dal rice", "dinner")];
    const [u] = usualMeals(meals, today, "lunch");
    expect(u.days).toBe(3);
    expect(u.entry.kcal).toBe(640);
    expect(usualMeals(meals, today, "dinner")).toEqual([]);
  });

  it("isn't offered again once it's logged today", () => {
    const meals = [1, 2, 3].map((n) => named(daysAgo(n), "Poha"));
    expect(usualFor(meals, today, "breakfast")).not.toBeNull();
    expect(usualFor([...meals, named(today, "poha")], today, "breakfast")).toBeNull();
  });

  it("treats punctuation and case as the same name", () => {
    expect(normaliseName("  Poha, with TEA! ")).toBe("poha with tea");
  });
});

describe("streak freeze", () => {
  const today = "2026-12-04";
  const on = (...ago: number[]) => ago.map((n) => ({ id: String(n), date: dateKey(addDays(fromKey(today), -n)), time: "12:00", meal: "lunch" as const, name: "x", items: [], kcal: 500, protein: 20, carbs: 0, fat: 0 }));

  it("forgives one missed day a week but not two in a row", () => {
    expect(loggingStreak(on(0, 1, 3, 4, 5), today)).toEqual({ days: 5, freezes: 1 });
    expect(loggingStreak(on(1, 2, 5, 6), today)).toEqual({ days: 2, freezes: 0 });
    expect(loggingStreak(on(1, 3, 5), today)).toEqual({ days: 2, freezes: 1 });
    expect(loggingStreak(on(1, 3, 4, 5, 6, 7, 8, 9, 11), today)).toEqual({ days: 9, freezes: 2 });
  });
});
