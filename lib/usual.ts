// "Your usual": meals someone eats again and again (the same breakfast most
// mornings), found from what they logged, so they can be logged in one tap.
// Worked out on the device; no AI.
import { addDays, dateKey, fromKey } from "./date";
import type { FoodEntry, MealType } from "./store";

export interface UsualMeal {
  /** Meal type + normalised name; stable across days. */
  key: string;
  meal: MealType;
  /** The latest time it was logged: its name, items and numbers are reused. */
  entry: FoodEntry;
  /** On how many different days it was eaten in the window. */
  days: number;
}

/** Look back this many days. */
export const USUAL_WINDOW = 14;
/** Eaten on at least this many different days to count as "usual". */
export const USUAL_MIN_DAYS = 3;

/** "Poha  with Tea!" and "poha with tea" are the same meal. */
export const normaliseName = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Habitual meals before `today`, most regular first. With `meal`, only that
 * meal type. Today's own entries don't count, so logging it today doesn't
 * change what's offered.
 */
export function usualMeals(meals: FoodEntry[], today: string, meal?: MealType): UsualMeal[] {
  const from = dateKey(addDays(fromKey(today), -USUAL_WINDOW));
  const groups = new Map<string, { entry: FoodEntry; dates: Set<string> }>();
  for (const m of meals) {
    if (m.date >= today || m.date < from) continue;
    if (meal && m.meal !== meal) continue;
    const name = normaliseName(m.name);
    if (!name) continue;
    const key = `${m.meal}:${name}`;
    const g = groups.get(key);
    if (!g) groups.set(key, { entry: m, dates: new Set([m.date]) });
    else {
      g.dates.add(m.date);
      if (`${m.date} ${m.time}` > `${g.entry.date} ${g.entry.time}`) g.entry = m;
    }
  }
  return [...groups.entries()]
    .filter(([, g]) => g.dates.size >= USUAL_MIN_DAYS)
    .map(([key, g]) => ({ key, meal: g.entry.meal, entry: g.entry, days: g.dates.size }))
    .sort((a, b) => b.days - a.days || (b.entry.date > a.entry.date ? 1 : -1));
}

/** The usual for this meal, if there is one and it isn't already logged today. */
export function usualFor(meals: FoodEntry[], today: string, meal: MealType): UsualMeal | null {
  const [top] = usualMeals(meals, today, meal);
  if (!top) return null;
  const name = normaliseName(top.entry.name);
  const loggedToday = meals.some((m) => m.date === today && m.meal === meal && normaliseName(m.name) === name);
  return loggedToday ? null : top;
}

/** The entry to save when the usual is logged again (new id, date and time are added by the caller). */
export function usualCopy(u: UsualMeal): Omit<FoodEntry, "id" | "date" | "time"> {
  const { meal, name, items, kcal, protein, carbs, fat, fiber, source } = u.entry;
  return { meal, name, items, kcal, protein, carbs, fat, fiber, source };
}
