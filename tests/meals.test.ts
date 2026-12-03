import { describe, expect, it } from "vitest";

import { buildSuggestion, defaultPrefs, fitsDiet, MEAL_IDEAS, mealBudget, portionLabel, roundServings, suggestMeals } from "@/lib/meals";
import type { FoodEntry } from "@/lib/store";

const byId = (id: string) => MEAL_IDEAS.find((i) => i.id === id)!;
const meal = (m: Partial<FoodEntry>): FoodEntry => ({ id: "x", date: "2024-06-26", time: "09:00", meal: "breakfast", name: "x", items: [], kcal: 0, protein: 0, carbs: 0, fat: 0, ...m });
const targets = { kcal: 2000, protein: 120 };

describe("meal ideas data", () => {
  it("every idea uses known foods and has a unique id", () => {
    expect(() => MEAL_IDEAS.forEach((i) => buildSuggestion(i))).not.toThrow();
    expect(new Set(MEAL_IDEAS.map((i) => i.id)).size).toBe(MEAL_IDEAS.length);
  });

  it("every diet has ideas for every meal", () => {
    for (const diet of ["vegan", "veg", "egg", "nonveg"] as const) {
      for (const m of ["breakfast", "lunch", "dinner", "snack"] as const) {
        const n = MEAL_IDEAS.filter((i) => i.meals.includes(m) && fitsDiet(i, defaultPrefs(diet))).length;
        expect(n, `${diet} ${m}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe("fitsDiet", () => {
  it("keeps meat, eggs and dairy to the right diets", () => {
    const fish = byId("fish-curry-rice");
    const eggs = byId("upma-eggs");
    const curd = byId("poha-curd");
    const plain = byId("idli-sambar");
    expect(fitsDiet(fish, defaultPrefs("veg"))).toBe(false);
    expect(fitsDiet(fish, defaultPrefs("egg"))).toBe(false);
    expect(fitsDiet(fish, defaultPrefs("nonveg"))).toBe(true);
    expect(fitsDiet(fish, { diet: "nonveg", meats: ["chicken"] })).toBe(false);
    expect(fitsDiet(eggs, defaultPrefs("veg"))).toBe(false);
    expect(fitsDiet(eggs, defaultPrefs("egg"))).toBe(true);
    expect(fitsDiet(curd, defaultPrefs("veg"))).toBe(true);
    expect(fitsDiet(curd, defaultPrefs("vegan"))).toBe(false);
    expect(fitsDiet(plain, defaultPrefs("vegan"))).toBe(true);
  });
});

describe("portions", () => {
  it("counts pieces in whole numbers and the rest in halves", () => {
    expect(roundServings("1 piece", 2.6)).toBe(3);
    expect(roundServings("1 piece", 0.2)).toBe(1);
    expect(roundServings("6 pieces", 0.5)).toBe(0.5);
    expect(roundServings("1 bowl", 1.3)).toBe(1.5);
  });

  it("writes portions the way people say them", () => {
    expect(portionLabel("1 piece", 3)).toBe("3 pieces");
    expect(portionLabel("1 piece", 1)).toBe("1 piece");
    expect(portionLabel("1 bowl", 1.5)).toBe("1½ bowls");
    expect(portionLabel("1 glass", 2)).toBe("2 glasses");
    expect(portionLabel("6 pieces", 0.5)).toBe("3 pieces");
    expect(portionLabel("2 tbsp", 1.5)).toBe("3 tbsp");
    expect(portionLabel("2 eggs", 0.5)).toBe("1 egg");
    expect(portionLabel("½ cup", 1.5)).toBe("¾ cup");
    expect(portionLabel("handful", 2)).toBe("2 × handful");
  });
});

describe("mealBudget", () => {
  it("shares out the whole day at breakfast", () => {
    const b = mealBudget("breakfast", targets, [], "breakfast");
    expect(b.kcal).toBe(500);
    expect(b.protein).toBe(30);
  });

  it("spreads what's left over the meals still to come", () => {
    const today = [meal({ meal: "breakfast", kcal: 500, protein: 30 })];
    // 1500 left over lunch, dinner and snack: lunch gets 35 / 75 of it.
    expect(mealBudget("lunch", targets, today, "lunch").kcal).toBe(700);
  });

  it("keeps snacks snack-sized, even late at night with nothing eaten", () => {
    expect(mealBudget("snack", targets, [], "snack").kcal).toBe(320);
    expect(mealBudget("snack", targets, [], "lunch").kcal).toBe(267);
  });

  it("never puts most of the day into one meal", () => {
    expect(mealBudget("dinner", targets, [], "dinner").kcal).toBe(900);
  });

  it("offers light options when the day is used up", () => {
    const b = mealBudget("dinner", targets, [meal({ kcal: 1950, protein: 100 })], "dinner");
    expect(b.full).toBe(true);
    const ideas = suggestMeals({ meal: "dinner", budget: b, prefs: defaultPrefs("veg") });
    expect(ideas.every((s) => s.idea.meals.includes("snack"))).toBe(true);
  });
});

describe("suggestMeals", () => {
  const budget = { kcal: 650, protein: 40, leftKcal: 1500, full: false };

  it("sizes ideas close to the budget", () => {
    const ideas = suggestMeals({ meal: "lunch", budget, prefs: defaultPrefs("nonveg"), seed: "a" });
    expect(ideas).toHaveLength(3);
    for (const s of ideas) expect(Math.abs(s.kcal - 650)).toBeLessThan(260);
  });

  it("respects the diet, hidden ideas and chosen meats", () => {
    const prefs = { ...defaultPrefs("nonveg"), meats: ["fish" as const], hidden: ["fish-curry-rice"] };
    for (let k = 0; k < 10; k++) {
      for (const s of suggestMeals({ meal: "lunch", budget, prefs, seed: String(k), limit: 10 })) {
        expect(s.idea.id).not.toBe("fish-curry-rice");
        expect(fitsDiet(s.idea, prefs)).toBe(true);
      }
    }
  });

  it("puts liked cuisines first and skips what was just eaten", () => {
    const south = suggestMeals({ meal: "breakfast", budget: { ...budget, kcal: 450, protein: 20 }, prefs: { ...defaultPrefs("veg"), cuisines: ["south"] }, seed: "x" });
    expect(south.filter((s) => s.idea.cuisine === "south").length).toBeGreaterThanOrEqual(2);
    const first = suggestMeals({ meal: "lunch", budget, prefs: defaultPrefs("veg"), seed: "y" })[0];
    const again = suggestMeals({ meal: "lunch", budget, prefs: defaultPrefs("veg"), seed: "y", recent: [first.idea.name] })[0];
    expect(again.idea.id).not.toBe(first.idea.id);
  });

  it("gives the same ideas for the same seed", () => {
    const a = suggestMeals({ meal: "dinner", budget, prefs: defaultPrefs("egg"), seed: "2024-06-26" }).map((s) => s.idea.id);
    const b = suggestMeals({ meal: "dinner", budget, prefs: defaultPrefs("egg"), seed: "2024-06-26" }).map((s) => s.idea.id);
    expect(a).toEqual(b);
  });
});
