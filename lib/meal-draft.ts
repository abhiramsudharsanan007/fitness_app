// Rules for a meal being reviewed: portions and corrections. Pure functions,
// tested in tests/meal-draft.test.ts.
import { FoodItem, scaleItem, totalsFromItems } from "./store";

export interface Portioned {
  items: FoodItem[];
  /** How many of the estimated portion were eaten (1 = as estimated). */
  servings?: number;
}

export const SERVING_STEP = 0.5;
const MIN = 0.5;
const MAX = 10;

/** The meal with `servings` portions of every item, and totals to match. */
export function withServings<T extends Portioned>(draft: T, servings: number) {
  const n = Math.min(MAX, Math.max(MIN, Math.round(servings / SERVING_STEP) * SERVING_STEP));
  const items = draft.items.map((it) => scaleItem(it, n));
  return { ...draft, servings: n, items, ...totalsFromItems(items) };
}

export const canServe = (servings: number, dir: 1 | -1) => (dir > 0 ? servings < MAX : servings > MIN);

/**
 * New items for the meal (edited by hand or corrected by the AI). Their
 * numbers become the new single portion, so the stepper counts from 1 again.
 */
export function withItems<T extends Portioned>(draft: T, items: FoodItem[]) {
  const settled = items.map(({ base: _b, factor: _f, ...it }) => it);
  return { ...draft, servings: 1, items: settled, ...totalsFromItems(settled) };
}
