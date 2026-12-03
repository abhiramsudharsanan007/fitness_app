// Common foods with typical values per 100 g (as eaten), so everyday items
// are found instantly, offline, and cost no AI tokens. Values are rounded
// typical figures from standard food tables; recipes vary.

export interface Per100 {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface LocalFood {
  name: string;
  /** Other words people search for. */
  aka?: string;
  per100: Per100;
  /** A typical portion: label and grams. */
  serving: [string, number];
}

const f = (name: string, kcal: number, protein: number, carbs: number, fat: number, fiber: number, serving: [string, number], aka?: string): LocalFood => ({
  name,
  aka,
  per100: { kcal, protein, carbs, fat, fiber },
  serving,
});

export const LOCAL_FOODS: LocalFood[] = [
  // Breads and grains
  f("Chapati", 297, 9.8, 46, 7.5, 4.9, ["1 piece", 40], "roti phulka wheat"),
  f("Paratha, plain", 320, 7, 45, 13, 4, ["1 piece", 80]),
  f("Aloo paratha", 260, 5.5, 36, 10.5, 3, ["1 piece", 120], "potato paratha"),
  f("Naan", 290, 9, 50, 5.5, 2, ["1 piece", 90]),
  f("Kerala parotta", 330, 7, 45, 14, 1.5, ["1 piece", 90], "porotta malabar"),
  f("Rice, white, cooked", 130, 2.7, 28, 0.3, 0.4, ["1 cup", 160], "chawal steamed plain"),
  f("Rice, brown, cooked", 123, 2.7, 25.6, 1, 1.6, ["1 cup", 160]),
  f("Jeera rice", 160, 3, 28, 4, 0.6, ["1 plate", 200], "cumin rice"),
  f("Curd rice", 140, 3.5, 20, 5, 0.5, ["1 bowl", 250], "thayir sadam"),
  f("Lemon rice", 175, 3, 28, 6, 1, ["1 plate", 250]),
  f("Khichdi", 120, 4.5, 20, 2.5, 2.5, ["1 bowl", 250]),
  f("Bread, white", 265, 9, 49, 3.2, 2.7, ["1 slice", 25]),
  f("Bread, brown", 247, 13, 41, 3.4, 7, ["1 slice", 28], "whole wheat"),
  f("Oats, dry", 389, 17, 66, 7, 10.6, ["½ cup", 40], "oatmeal porridge"),
  f("Muesli", 370, 10, 66, 6, 7, ["1 bowl", 50]),
  f("Cornflakes", 360, 7.5, 84, 0.4, 3, ["1 bowl", 30], "cereal"),
  f("Pasta, cooked", 158, 5.8, 31, 0.9, 1.8, ["1 plate", 220], "spaghetti penne"),
  f("Instant noodles", 445, 9, 62, 17, 2, ["1 pack", 70], "maggi"),

  // South Indian
  f("Idli", 140, 4.5, 29, 0.4, 1.5, ["1 piece", 40]),
  f("Dosa, plain", 168, 3.9, 29, 3.7, 1, ["1 piece", 75]),
  f("Masala dosa", 190, 4, 27, 7.5, 2, ["1 piece", 180]),
  f("Medu vada", 300, 9, 30, 16, 3, ["1 piece", 50], "vadai"),
  f("Sambar", 65, 3, 9, 2, 2.5, ["1 bowl", 200]),
  f("Rasam", 30, 1, 5, 0.8, 0.8, ["1 bowl", 200]),
  f("Upma", 150, 3.5, 22, 5.5, 1.5, ["1 bowl", 200]),
  f("Pongal", 155, 4.5, 22, 5.5, 1.5, ["1 bowl", 200]),
  f("Appam", 150, 2.5, 28, 3, 1, ["1 piece", 50]),
  f("Puttu", 165, 3, 35, 1.5, 2, ["1 serving", 150]),
  f("Coconut chutney", 200, 2.5, 8, 18, 4, ["2 tbsp", 30]),

  // Curries and dals
  f("Dal tadka", 120, 6, 15, 4, 4, ["1 bowl", 200], "dal fry toor lentil"),
  f("Dal makhani", 160, 6, 15, 8.5, 4, ["1 bowl", 200]),
  f("Rajma curry", 140, 6, 18, 5, 6, ["1 bowl", 200], "kidney beans"),
  f("Chole", 160, 7, 20, 6, 6, ["1 bowl", 200], "chana masala chickpea"),
  f("Paneer butter masala", 230, 8, 8, 19, 1.5, ["1 bowl", 200]),
  f("Palak paneer", 170, 8, 6, 13, 2, ["1 bowl", 200]),
  f("Mixed veg sabzi", 90, 2.5, 9, 5, 3, ["1 bowl", 150], "vegetable curry"),
  f("Aloo sabzi", 120, 2, 15, 6, 2, ["1 bowl", 150], "potato curry"),
  f("Bhindi fry", 100, 2, 8, 7, 3, ["1 bowl", 150], "okra"),
  f("Chicken curry", 150, 14, 4, 9, 1, ["1 bowl", 200]),
  f("Butter chicken", 210, 14, 6, 14, 1, ["1 bowl", 200], "murgh makhani"),
  f("Egg curry", 150, 9, 5, 10.5, 1, ["1 bowl", 200]),
  f("Fish curry", 130, 14, 3, 7, 0.5, ["1 bowl", 200]),
  f("Chicken biryani", 165, 8, 22, 5, 1, ["1 plate", 300]),
  f("Veg biryani", 150, 3.5, 24, 4.5, 2, ["1 plate", 300]),
  f("Raita", 60, 3, 5, 3, 0.5, ["1 bowl", 100]),
  f("Mutton curry", 200, 16, 4, 13, 1, ["1 bowl", 200], "lamb goat gosht"),
  f("Mutton biryani", 180, 9, 21, 7, 1, ["1 plate", 300]),
  f("Prawn curry", 140, 15, 5, 7, 1, ["1 bowl", 200], "shrimp jhinga"),
  f("Soya chunk curry", 120, 11, 9, 4.5, 4, ["1 bowl", 200], "meal maker"),
  f("Green chutney", 60, 2, 8, 2.5, 3, ["2 tbsp", 30], "mint coriander"),

  // Protein
  f("Chicken breast, cooked", 165, 31, 0, 3.6, 0, ["1 piece", 120], "grilled"),
  f("Tandoori chicken", 160, 24, 3, 6, 0.5, ["1 leg", 150]),
  f("Chicken 65", 260, 20, 10, 15, 0.5, ["1 plate", 150]),
  f("Fish fry", 230, 22, 5, 13, 0.3, ["1 piece", 100]),
  f("Salmon, cooked", 206, 22, 0, 12, 0, ["1 fillet", 150]),
  f("Egg, boiled", 155, 13, 1.1, 11, 0, ["1 egg", 50], "anda"),
  f("Egg white", 52, 11, 0.7, 0.2, 0, ["1 white", 33]),
  f("Omelette", 154, 11, 1, 12, 0, ["2 eggs", 120]),
  f("Paneer", 265, 18.3, 1.2, 20.8, 0, ["100 g", 100], "cottage cheese"),
  f("Tofu, firm", 144, 17, 3, 9, 2, ["100 g", 100]),
  f("Soya chunks, dry", 345, 52, 33, 0.5, 13, ["30 g", 30], "nutrela"),
  f("Grilled fish", 140, 26, 0, 4, 0, ["1 piece", 150], "seer tilapia pomfret"),
  f("Chicken tikka", 150, 25, 3, 5, 0.5, ["6 pieces", 150]),
  f("Paneer tikka", 220, 16, 6, 15, 1, ["6 pieces", 150]),
  f("Egg bhurji", 180, 12, 3, 13, 0.5, ["1 plate", 120], "scrambled eggs anda"),
  f("Paneer bhurji", 240, 15, 5, 18, 1, ["1 plate", 120]),
  f("Tofu stir-fry", 130, 11, 7, 7, 2, ["1 bowl", 200]),
  f("Besan chilla", 200, 10, 25, 7, 5, ["1 piece", 80], "gram flour pancake cheela"),
  f("Moong dal chilla", 170, 11, 22, 4, 4, ["1 piece", 80], "pesarattu"),
  f("Sprouts salad", 70, 5, 10, 1, 3, ["1 bowl", 150], "moong"),
  f("Whey protein", 400, 78, 8, 6, 0, ["1 scoop", 30], "protein powder shake"),

  // Dairy and drinks
  f("Milk, toned", 58, 3.2, 4.8, 3, 0, ["1 glass", 250], "doodh"),
  f("Curd", 61, 3.5, 4.7, 3.3, 0, ["1 bowl", 150], "dahi yogurt"),
  f("Greek yogurt, plain", 73, 10, 3.9, 1.9, 0, ["1 cup", 170]),
  f("Cheese slice", 300, 18, 6, 23, 0, ["1 slice", 20]),
  f("Tea with milk and sugar", 40, 1, 6, 1.2, 0, ["1 cup", 150], "chai"),
  f("Coffee with milk and sugar", 45, 1.3, 6.5, 1.5, 0, ["1 cup", 150], "filter coffee"),
  f("Lassi, sweet", 90, 3, 14, 2.5, 0, ["1 glass", 250]),
  f("Buttermilk", 25, 1.5, 2.5, 1, 0, ["1 glass", 250], "chaas mor"),
  f("Orange juice", 45, 0.7, 10.4, 0.2, 0.2, ["1 glass", 250]),
  f("Coconut water", 19, 0.7, 3.7, 0.2, 1.1, ["1 glass", 250]),
  f("Cola", 42, 0, 10.6, 0, 0, ["1 can", 330], "coke pepsi soft drink"),
  f("Beer", 43, 0.5, 3.6, 0, 0, ["1 bottle", 330]),

  // Fruit and veg
  f("Banana", 89, 1.1, 23, 0.3, 2.6, ["1 medium", 118]),
  f("Apple", 52, 0.3, 14, 0.2, 2.4, ["1 medium", 180]),
  f("Mango", 60, 0.8, 15, 0.4, 1.6, ["1 cup", 165]),
  f("Orange", 47, 0.9, 12, 0.1, 2.4, ["1 medium", 130]),
  f("Papaya", 43, 0.5, 11, 0.3, 1.7, ["1 cup", 145]),
  f("Grapes", 69, 0.7, 18, 0.2, 0.9, ["1 cup", 150]),
  f("Avocado", 160, 2, 8.5, 14.7, 6.7, ["½ fruit", 75]),
  f("Potato, boiled", 87, 1.9, 20, 0.1, 1.8, ["1 medium", 150]),
  f("Sweet potato, baked", 90, 2, 21, 0.2, 3.3, ["1 medium", 130]),
  f("Broccoli", 35, 2.4, 7, 0.4, 3.3, ["1 cup", 90]),
  f("Green salad", 20, 1.2, 3.5, 0.2, 1.8, ["1 bowl", 100], "cucumber tomato lettuce"),

  // Nuts, fats, sweets, snacks
  f("Almonds", 579, 21, 22, 50, 12.5, ["handful", 25], "badam"),
  f("Peanuts, roasted", 585, 24, 21, 50, 8, ["handful", 30], "groundnut"),
  f("Peanut butter", 588, 25, 20, 50, 6, ["1 tbsp", 16]),
  f("Ghee", 900, 0, 0, 100, 0, ["1 tsp", 5]),
  f("Butter", 717, 0.9, 0.1, 81, 0, ["1 tsp", 5]),
  f("Honey", 304, 0.3, 82, 0, 0, ["1 tbsp", 21]),
  f("Sugar", 387, 0, 100, 0, 0, ["1 tsp", 4]),
  f("Hummus", 166, 7.9, 14, 9.6, 6, ["2 tbsp", 30]),
  f("Dark chocolate", 546, 4.9, 61, 31, 7, ["2 squares", 20]),
  f("Ice cream, vanilla", 207, 3.5, 24, 11, 0.7, ["1 scoop", 66]),
  f("Gulab jamun", 375, 5, 52, 16, 0.5, ["1 piece", 40]),
  f("Samosa", 290, 5, 30, 17, 2.5, ["1 piece", 90]),
  f("Vada pav", 280, 6, 38, 11, 3, ["1 piece", 140]),
  f("Dhokla", 160, 6, 25, 4, 2, ["2 pieces", 80]),
  f("Poha", 160, 3, 27, 4.5, 1.5, ["1 plate", 200]),
  f("Pizza, cheese", 266, 11, 33, 10, 2.3, ["1 slice", 107]),
  f("Burger, chicken", 250, 13, 25, 11, 1.5, ["1 burger", 180]),
  f("French fries", 312, 3.4, 41, 15, 3.8, ["medium", 117], "chips"),
];

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ");

/** Best local matches for a query, most relevant first. */
export function searchLocalFoods(query: string, limit = 6): LocalFood[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored = LOCAL_FOODS.map((food) => {
    const name = norm(food.name);
    const hay = `${name} ${norm(food.aka ?? "")}`;
    let score = 0;
    for (const w of words) {
      if (name.startsWith(w)) score += 3;
      else if (new RegExp(`\\b${w}`).test(hay)) score += 2;
      else if (hay.includes(w)) score += 1;
      else return { food, score: 0 };
    }
    return { food, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length)
    .slice(0, limit)
    .map((s) => s.food);
}
