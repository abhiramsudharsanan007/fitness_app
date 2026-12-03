// Which meal "now" is, and the meal picker options, shared by the Eat cards.
import { MEAL_TYPES, MealType } from "@/lib/store";

export const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({
  value: m,
  label: m.charAt(0).toUpperCase() + m.slice(1),
}));

export function mealForNow(): MealType {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 22) return "dinner";
  return "snack";
}
