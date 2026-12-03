// Meal ideas: real meal combinations built from the local food table, sized
// to what's left of the user's day and ranked by their tastes. Runs on the
// device, costs no AI tokens, and works offline.
//
// How a suggestion is made:
// 1. Budget: the calories and protein still open today are shared out over
//    the meals still to come (breakfast 25%, lunch 35%, dinner 30%, snack 10%).
// 2. Filter: only ideas that fit the diet (vegan, vegetarian, eggetarian,
//    non-vegetarian with chosen meats), minus ideas marked "Not for me".
// 3. Size: portions are scaled towards the budget, in whole pieces and half
//    bowls, so a suggestion is something you could actually serve.
// 4. Rank: closest to the budget, enough protein, favourite cuisines first,
//    nothing eaten in the last few days, with a daily shuffle for variety.
import { LOCAL_FOODS, LocalFood } from "./foods";
import type { FoodEntry, FoodItem, MealType } from "./store";

export type Diet = "vegan" | "veg" | "egg" | "nonveg";
export type Meat = "chicken" | "fish" | "seafood" | "mutton";
export type Cuisine = "south" | "north" | "global";

export interface FoodPrefs {
  diet: Diet;
  /** For non-vegetarians: the meats they eat. */
  meats: Meat[];
  /** Cuisines they like; ideas from these come first. Empty = no preference. */
  cuisines: Cuisine[];
  /** Ideas marked "Not for me". */
  hidden: string[];
}

export const DIETS: { value: Diet; label: string; hint: string }[] = [
  { value: "veg", label: "Vegetarian", hint: "No meat, fish or eggs" },
  { value: "egg", label: "Eggetarian", hint: "Vegetarian, plus eggs" },
  { value: "nonveg", label: "Non-vegetarian", hint: "Meat, fish and eggs" },
  { value: "vegan", label: "Vegan", hint: "No animal products" },
];
export const MEATS: { value: Meat; label: string }[] = [
  { value: "chicken", label: "Chicken" },
  { value: "fish", label: "Fish" },
  { value: "seafood", label: "Prawns" },
  { value: "mutton", label: "Mutton" },
];
export const CUISINES: { value: Cuisine; label: string }[] = [
  { value: "south", label: "South Indian" },
  { value: "north", label: "North Indian" },
  { value: "global", label: "Simple and global" },
];

export const defaultPrefs = (diet: Diet): FoodPrefs => ({
  diet,
  meats: MEATS.map((m) => m.value),
  cuisines: [],
  hidden: [],
});

// ── What each food contains ──────────────────
type Tag = Meat | "egg" | "dairy";
const DAIRY = new Set([
  "Paratha, plain", "Aloo paratha", "Naan", "Curd rice", "Pongal", "Dal makhani", "Paneer butter masala", "Palak paneer",
  "Butter chicken", "Raita", "Paneer", "Paneer tikka", "Paneer bhurji", "Whey protein", "Milk, toned", "Curd",
  "Greek yogurt, plain", "Cheese slice", "Tea with milk and sugar", "Coffee with milk and sugar", "Lassi, sweet",
  "Buttermilk", "Ghee", "Butter", "Honey", "Ice cream, vanilla", "Gulab jamun", "Pizza, cheese", "Muesli",
]);
function tagsOf(food: LocalFood): Tag[] {
  const n = food.name.toLowerCase();
  const tags: Tag[] = [];
  if (/chicken/.test(n)) tags.push("chicken");
  if (/fish|salmon/.test(n)) tags.push("fish");
  if (/prawn/.test(n)) tags.push("seafood");
  if (/mutton/.test(n)) tags.push("mutton");
  if (/\begg|omelette/.test(n)) tags.push("egg");
  if (DAIRY.has(food.name)) tags.push("dairy");
  return tags;
}

// ── The ideas ────────────────────────────────
export interface MealIdea {
  id: string;
  name: string;
  meals: MealType[];
  cuisine: Cuisine;
  /** Food name from LOCAL_FOODS and how many of its servings. */
  items: [string, number][];
}

const B: MealType[] = ["breakfast"];
const LD: MealType[] = ["lunch", "dinner"];
const D: MealType[] = ["dinner"];
const S: MealType[] = ["snack"];
const BS: MealType[] = ["breakfast", "snack"];

const idea = (id: string, name: string, meals: MealType[], cuisine: Cuisine, items: [string, number][]): MealIdea => ({ id, name, meals, cuisine, items });

export const MEAL_IDEAS: MealIdea[] = [
  // Breakfast
  idea("idli-sambar", "Idli with sambar", B, "south", [["Idli", 3], ["Sambar", 1], ["Coconut chutney", 1]]),
  idea("masala-dosa", "Masala dosa with sambar", B, "south", [["Masala dosa", 1], ["Sambar", 1]]),
  idea("pongal", "Pongal with sambar", B, "south", [["Pongal", 1], ["Sambar", 1]]),
  idea("upma-eggs", "Upma and boiled eggs", B, "south", [["Upma", 1], ["Egg, boiled", 2]]),
  idea("pesarattu", "Moong dal chilla with chutney", B, "south", [["Moong dal chilla", 2], ["Green chutney", 1]]),
  idea("appam-egg", "Appam with egg curry", B, "south", [["Appam", 2], ["Egg curry", 1]]),
  idea("puttu-kadala", "Puttu with kadala curry", B, "south", [["Puttu", 1], ["Chole", 1]]),
  idea("dosa-sambar", "Dosa with sambar and chutney", B, "south", [["Dosa, plain", 2], ["Sambar", 1], ["Coconut chutney", 1]]),
  idea("poha-curd", "Poha with curd", B, "north", [["Poha", 1], ["Curd", 1]]),
  idea("besan-chilla", "Besan chilla with curd", B, "north", [["Besan chilla", 2], ["Curd", 1]]),
  idea("egg-bhurji-roti", "Egg bhurji with chapati", B, "north", [["Egg bhurji", 1], ["Chapati", 2]]),
  idea("paneer-bhurji-roti", "Paneer bhurji with chapati", B, "north", [["Paneer bhurji", 1], ["Chapati", 2]]),
  idea("aloo-paratha", "Aloo paratha with curd", B, "north", [["Aloo paratha", 1], ["Curd", 1]]),
  idea("oats-milk", "Oats with milk and banana", B, "global", [["Oats, dry", 1], ["Milk, toned", 1], ["Banana", 1]]),
  idea("omelette-toast", "Omelette and brown toast", B, "global", [["Omelette", 1], ["Bread, brown", 2]]),
  idea("yogurt-muesli", "Greek yogurt with muesli and fruit", B, "global", [["Greek yogurt, plain", 1], ["Muesli", 1], ["Banana", 1]]),
  idea("pb-toast", "Peanut butter toast and milk", B, "global", [["Bread, brown", 2], ["Peanut butter", 1], ["Milk, toned", 1]]),
  idea("tofu-toast", "Tofu scramble on toast", B, "global", [["Tofu stir-fry", 1], ["Bread, brown", 2]]),

  // Lunch and dinner
  idea("sambar-rice", "Rice, sambar, vegetables and curd", LD, "south", [["Rice, white, cooked", 1], ["Sambar", 1], ["Mixed veg sabzi", 1], ["Curd", 1]]),
  idea("fish-curry-rice", "Fish curry with rice", LD, "south", [["Rice, white, cooked", 1], ["Fish curry", 1], ["Mixed veg sabzi", 1]]),
  idea("chicken-curry-rice", "Chicken curry with rice and salad", LD, "south", [["Rice, white, cooked", 1], ["Chicken curry", 1], ["Green salad", 1]]),
  idea("prawn-curry-rice", "Prawn curry with rice", LD, "south", [["Rice, white, cooked", 1], ["Prawn curry", 1], ["Bhindi fry", 1]]),
  idea("fish-fry-meal", "Fish fry, rice and rasam", LD, "south", [["Rice, white, cooked", 1], ["Fish fry", 1], ["Rasam", 1], ["Green salad", 1]]),
  idea("parotta-chicken", "Kerala parotta with chicken curry", LD, "south", [["Kerala parotta", 2], ["Chicken curry", 1]]),
  idea("curd-rice-sprouts", "Curd rice with sprouts salad", LD, "south", [["Curd rice", 1], ["Sprouts salad", 1]]),
  idea("dosa-egg-curry", "Dosa with egg curry", D, "south", [["Dosa, plain", 2], ["Egg curry", 1]]),
  idea("rasam-rice-egg", "Rasam rice with egg fry", LD, "south", [["Rice, white, cooked", 1], ["Rasam", 1], ["Omelette", 1], ["Bhindi fry", 1]]),
  idea("dal-roti", "Dal, chapati and vegetables", LD, "north", [["Chapati", 3], ["Dal tadka", 1], ["Mixed veg sabzi", 1], ["Green salad", 1]]),
  idea("rajma-chawal", "Rajma chawal", LD, "north", [["Rice, white, cooked", 1], ["Rajma curry", 1], ["Green salad", 1]]),
  idea("chole-roti", "Chole with chapati", LD, "north", [["Chapati", 2], ["Chole", 1], ["Green salad", 1]]),
  idea("palak-paneer-roti", "Palak paneer with chapati", LD, "north", [["Chapati", 2], ["Palak paneer", 1], ["Green salad", 1]]),
  idea("chicken-biryani", "Chicken biryani with raita", LD, "north", [["Chicken biryani", 1], ["Raita", 1]]),
  idea("veg-biryani", "Veg biryani with raita", LD, "north", [["Veg biryani", 1], ["Raita", 1]]),
  idea("mutton-biryani", "Mutton biryani with raita", LD, "north", [["Mutton biryani", 1], ["Raita", 1]]),
  idea("mutton-curry-roti", "Mutton curry with chapati", LD, "north", [["Chapati", 2], ["Mutton curry", 1], ["Green salad", 1]]),
  idea("butter-chicken-roti", "Butter chicken with chapati", LD, "north", [["Chapati", 2], ["Butter chicken", 1], ["Green salad", 1]]),
  idea("egg-curry-roti", "Egg curry with chapati", LD, "north", [["Chapati", 2], ["Egg curry", 1], ["Mixed veg sabzi", 1]]),
  idea("soya-curry-rice", "Soya chunk curry with rice", LD, "north", [["Rice, white, cooked", 1], ["Soya chunk curry", 1], ["Green salad", 1]]),
  idea("chicken-tikka-plate", "Chicken tikka, chapati and salad", D, "north", [["Chicken tikka", 1], ["Chapati", 1], ["Green salad", 1], ["Green chutney", 1]]),
  idea("paneer-tikka-plate", "Paneer tikka, chapati and salad", D, "north", [["Paneer tikka", 1], ["Chapati", 1], ["Green salad", 1], ["Green chutney", 1]]),
  idea("khichdi-raita", "Khichdi with raita", D, "north", [["Khichdi", 1], ["Raita", 1]]),
  idea("tandoori-meal", "Tandoori chicken with dal and salad", D, "north", [["Tandoori chicken", 1], ["Dal tadka", 1], ["Green salad", 1]]),
  idea("chicken-bowl", "Chicken, brown rice and broccoli", LD, "global", [["Chicken breast, cooked", 1], ["Rice, brown, cooked", 1], ["Broccoli", 1]]),
  idea("salmon-plate", "Salmon with rice and broccoli", LD, "global", [["Salmon, cooked", 1], ["Rice, brown, cooked", 1], ["Broccoli", 1]]),
  idea("grilled-fish-plate", "Grilled fish with sweet potato", D, "global", [["Grilled fish", 1], ["Sweet potato, baked", 1], ["Green salad", 1]]),
  idea("tofu-bowl", "Tofu stir-fry with brown rice", LD, "global", [["Tofu stir-fry", 1], ["Rice, brown, cooked", 1]]),
  idea("paneer-pasta", "Pasta with paneer and salad", LD, "global", [["Pasta, cooked", 1], ["Paneer", 0.5], ["Green salad", 1]]),

  // Snacks
  idea("banana-pb", "Banana with peanut butter", S, "global", [["Banana", 1], ["Peanut butter", 1]]),
  idea("almonds-apple", "Almonds and an apple", S, "global", [["Almonds", 1], ["Apple", 1]]),
  idea("greek-yogurt", "Greek yogurt with honey", S, "global", [["Greek yogurt, plain", 1], ["Honey", 0.5]]),
  idea("whey-shake", "Protein shake with milk", BS, "global", [["Whey protein", 1], ["Milk, toned", 1]]),
  idea("boiled-eggs", "Two boiled eggs", S, "global", [["Egg, boiled", 2]]),
  idea("sprouts", "Sprouts salad", S, "north", [["Sprouts salad", 1]]),
  idea("peanuts-chaas", "Roasted peanuts and buttermilk", S, "north", [["Peanuts, roasted", 1], ["Buttermilk", 1]]),
  idea("dhokla", "Dhokla with green chutney", S, "north", [["Dhokla", 1], ["Green chutney", 1]]),
  idea("hummus-veg", "Hummus with salad vegetables", S, "global", [["Hummus", 1], ["Green salad", 1]]),
  idea("fruit-curd", "Papaya with curd", S, "global", [["Papaya", 1], ["Curd", 1]]),
  idea("chicken-tikka-snack", "Chicken tikka bites", S, "north", [["Chicken tikka", 0.5]]),
  idea("paneer-snack", "Paneer tikka bites", S, "north", [["Paneer tikka", 0.5]]),
  idea("sundal", "Chickpea sundal", S, "south", [["Chole", 0.5], ["Coconut water", 1]]),
  idea("chai-almonds", "Tea with almonds", S, "north", [["Tea with milk and sugar", 1], ["Almonds", 1]]),
];

const FOODS = new Map(LOCAL_FOODS.map((f) => [f.name, f]));
const foodOf = (name: string) => {
  const f = FOODS.get(name);
  if (!f) throw new Error(`Meal idea uses an unknown food: ${name}`);
  return f;
};

const ideaTags = (i: MealIdea) => new Set(i.items.flatMap(([n]) => tagsOf(foodOf(n))));
const MEAT_TAGS: Meat[] = ["chicken", "fish", "seafood", "mutton"];

/** Does this idea fit the user's diet? */
export function fitsDiet(i: MealIdea, prefs: Pick<FoodPrefs, "diet" | "meats">) {
  const tags = ideaTags(i);
  const meats = MEAT_TAGS.filter((m) => tags.has(m));
  if (prefs.diet === "nonveg") return meats.every((m) => prefs.meats.includes(m));
  if (meats.length) return false;
  if (prefs.diet === "egg") return true;
  if (tags.has("egg")) return false;
  return prefs.diet === "veg" || !tags.has("dairy");
}

// ── Budget ───────────────────────────────────
export const MEAL_SHARE: Record<MealType, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 };
const MAINS: MealType[] = ["breakfast", "lunch", "dinner"];

export interface MealBudget {
  kcal: number;
  protein: number;
  /** Calories left in the whole day. */
  leftKcal: number;
  /** The day's calories are used up; ideas are light options. */
  full: boolean;
}

/**
 * Calories and protein to aim for in `meal`, from what is left of the day.
 * `now` is the meal of the current time of day: mains before it are over.
 */
export function mealBudget(meal: MealType, targets: { kcal: number; protein: number }, today: FoodEntry[], now: MealType): MealBudget {
  const eatenKcal = today.reduce((a, m) => a + m.kcal, 0);
  const eatenProtein = today.reduce((a, m) => a + m.protein, 0);
  const leftKcal = Math.max(0, targets.kcal - eatenKcal);
  const leftProtein = Math.max(0, targets.protein - eatenProtein);
  const logged = new Set(today.map((m) => m.meal));
  // Late at night ("snack" time) every main meal is over.
  const from = meal === "snack" ? (now === "snack" ? MAINS.length : MAINS.indexOf(now)) : MAINS.indexOf(meal);
  const open = new Set<MealType>([meal]);
  for (const t of MAINS) if (MAINS.indexOf(t) >= from && !logged.has(t)) open.add(t);
  if (!logged.has("snack")) open.add("snack");
  const share = MEAL_SHARE[meal] / [...open].reduce((a, t) => a + MEAL_SHARE[t], 0);

  const floor = meal === "snack" ? 120 : 250;
  const full = leftKcal < floor;
  // A meal never grows past 1.6 times its usual size (and never above 45% of
  // the day), even if earlier meals were skipped.
  const cap = Math.min(0.45, MEAL_SHARE[meal] * 1.6);
  const kcal = full ? 150 : Math.min(Math.max(leftKcal * share, floor), targets.kcal * cap, leftKcal);
  const protein = Math.max(8, Math.min(leftProtein * share, targets.protein * cap));
  return { kcal: Math.round(kcal), protein: Math.round(protein), leftKcal: Math.round(leftKcal), full };
}

// ── Sizing ───────────────────────────────────
// Portions are counted in the food's own serving: "1 piece", "6 pieces",
// "1 bowl", "2 tbsp", "½ cup". Countable things come in whole numbers,
// everything else in halves.
const COUNTABLE = /^(piece|egg|slice|medium|leg|burger|fillet|scoop|white|can|bottle|pack|square)$/;

const singular = (noun: string) => {
  const one = noun.replace(/(es|s)$/, "");
  return COUNTABLE.test(one) ? one : COUNTABLE.test(noun.replace(/s$/, "")) ? noun.replace(/s$/, "") : noun;
};
const plural = (noun: string) => (noun === "medium" ? noun : /(s|sh|ss)$/.test(noun) ? `${noun}es` : `${noun}s`);
const fraction = (n: number) => {
  const whole = Math.floor(n + 1e-9);
  const part = ["", "¼", "½", "¾"][Math.round((n - whole) * 4) % 4];
  return whole || !part ? `${whole}${part}` : part;
};

function parseServing(label: string) {
  const m = /^(\d+|½) (.+)$/.exec(label);
  if (!m) return null;
  const count = m[1] === "½" ? 0.5 : Number(m[1]);
  return { count, noun: m[2], countable: COUNTABLE.test(singular(m[2])) };
}

/** How many servings to serve when aiming for `n`. */
export function roundServings(label: string, n: number) {
  const s = parseServing(label);
  if (s?.countable) return Math.max(1, Math.round(n * s.count)) / s.count;
  return Math.max(0.5, Math.round(n * 2) / 2);
}

/** "3 pieces", "1½ bowls", "3 tbsp", "2 × medium". */
export function portionLabel(label: string, n: number) {
  const s = parseServing(label);
  if (!s) return n === 1 ? label : `${fraction(n)} × ${label}`;
  const total = s.count * n;
  const noun = total > 1 ? (s.count === 1 ? plural(s.noun) : s.noun) : s.count === 1 ? s.noun : singular(s.noun);
  return `${fraction(total)} ${noun}`;
}

export interface Suggestion {
  idea: MealIdea;
  items: FoodItem[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The idea's foods, scaled by `factor` (sides like salad and chutney stay as they are). */
export function buildSuggestion(i: MealIdea, factor = 1): Suggestion {
  const items: FoodItem[] = i.items.map(([name, servings]) => {
    const food = foodOf(name);
    const [label, grams] = food.serving;
    const side = (food.per100.kcal * grams) / 100 < 70;
    const n = side ? servings : roundServings(label, servings * factor);
    const g = (grams * n) / 100;
    const p = food.per100;
    return {
      name: food.name,
      qty: portionLabel(label, n),
      kcal: Math.round(p.kcal * g),
      protein: r1(p.protein * g),
      carbs: r1(p.carbs * g),
      fat: r1(p.fat * g),
      fiber: r1(p.fiber * g),
    };
  });
  const sum = (k: "kcal" | "protein" | "carbs" | "fat" | "fiber") => items.reduce((a, x) => a + (x[k] ?? 0), 0);
  return { idea: i, items, kcal: Math.round(sum("kcal")), protein: Math.round(sum("protein")), carbs: Math.round(sum("carbs")), fat: Math.round(sum("fat")), fiber: Math.round(sum("fiber")) };
}

/** Same seed, same order: ideas stay put while you look, and change day to day. */
function jitter(seed: string) {
  let h = 2166136261;
  for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * The best `limit` ideas for `meal`, sized to `budget`.
 * `recent` are meal names logged in the last few days, for variety.
 */
export function suggestMeals(opts: {
  meal: MealType;
  budget: MealBudget;
  prefs: FoodPrefs;
  recent?: string[];
  seed?: string;
  limit?: number;
}): Suggestion[] {
  const { meal, budget, prefs, recent = [], seed = "", limit = 3 } = opts;
  const seen = new Set(recent.map((n) => n.trim().toLowerCase()));
  const hidden = new Set(prefs.hidden);
  // When the day is full, any meal can only be a light snack.
  const slot: MealType = budget.full ? "snack" : meal;

  return MEAL_IDEAS.filter((i) => i.meals.includes(slot) && !hidden.has(i.id) && fitsDiet(i, prefs))
    .map((i) => {
      const base = buildSuggestion(i);
      const s = buildSuggestion(i, Math.min(1.6, Math.max(0.6, budget.kcal / base.kcal)));
      let score = Math.abs(s.kcal - budget.kcal) / budget.kcal;
      score += Math.max(0, 0.8 - s.protein / budget.protein) * 1.2;
      if (prefs.cuisines.length) score += prefs.cuisines.includes(i.cuisine) ? -0.15 : 0.15;
      if (seen.has(i.name.toLowerCase())) score += 0.6;
      score += jitter(`${seed}:${i.id}`) * 0.3;
      return { s, score };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((x) => x.s);
}

/** One line for the coach, so its advice respects the diet. */
export function prefsSummary(p: FoodPrefs | null) {
  if (!p) return "";
  const diet = DIETS.find((d) => d.value === p.diet)?.label.toLowerCase() ?? p.diet;
  const meats = p.diet === "nonveg" ? `, eats ${p.meats.map((m) => MEATS.find((x) => x.value === m)?.label.toLowerCase()).join(", ") || "no meat"}` : "";
  const cuisines = p.cuisines.length ? `, prefers ${p.cuisines.map((c) => CUISINES.find((x) => x.value === c)?.label).join(" and ")} food` : "";
  return `Diet: ${diet}${meats}${cuisines}.`;
}
