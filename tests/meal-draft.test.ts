// Reviewing an estimate: portions and corrections.
import { describe, expect, it } from "vitest";

import { canServe, withItems, withServings } from "@/lib/meal-draft";

const item = (name: string, kcal: number, protein = 3) => ({ name, qty: "1 bowl", kcal, protein, carbs: 10, fat: 5, fiber: 1 });
const draft = { name: "Lunch", items: [item("Dal", 181, 9), item("Rice", 205)] };

describe("portions", () => {
  it("scales every item and the totals", () => {
    const d = withServings(draft, 2);
    expect(d.items.map((i) => i.kcal)).toEqual([362, 410]);
    expect(d).toMatchObject({ servings: 2, kcal: 772, protein: 24 });
    expect(d.items[0].qty).toBe("1 bowl ×2");
  });

  it("comes back to the exact estimate", () => {
    const back = withServings(withServings(withServings(draft, 0.5), 1.5), 1);
    expect(back.items.map((i) => [i.kcal, i.protein, i.qty])).toEqual([[181, 9, "1 bowl"], [205, 3, "1 bowl"]]);
    expect(back.kcal).toBe(386);
  });

  it("stays between half and ten portions", () => {
    expect(withServings(draft, 0).servings).toBe(0.5);
    expect(withServings(draft, 99).servings).toBe(10);
    expect([canServe(0.5, -1), canServe(1, -1), canServe(10, 1)]).toEqual([false, true, false]);
  });

  it("counts from one again after a correction", () => {
    const two = withServings(draft, 2);
    const fixed = withItems(two, [...two.items, item("Curd", 60)]);
    expect(fixed).toMatchObject({ servings: 1, kcal: 832 });
    expect(withServings(fixed, 0.5).items[0].kcal).toBe(181);
  });
});
