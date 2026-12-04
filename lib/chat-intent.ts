// What a Coach chat message asks to log, if anything. "Drank 500 ml water",
// "weighed 78.4 kg", "walked 6000 steps", "slept 7.5 hours" are read here on
// the device (no AI). "Had 2 idli and sambar for breakfast" is a meal: the app
// sends just that text to the food reader (/api/food/parse), not the coach.
// Questions are never logs. Tested in tests/chat-intent.test.ts.
import type { MealType } from "./store";

export type ChatIntent =
  | { kind: "water"; ml: number }
  | { kind: "weight"; kg: number }
  | { kind: "steps"; steps: number }
  | { kind: "sleep"; hours: number }
  | { kind: "food"; text: string; meal: MealType | null };

const QUESTION = /\?\s*$|^(what|how|why|when|which|should|can|could|is|are|do|does|did\s+(?:i|you|my|we)|will|would|tell|give|plan|suggest|recommend|explain)\b/i;
const num = (s: string) => parseFloat(s.replace(/,/g, ""));

const WATER_PHRASE = /(\d+(?:[.,]\d+)?|\ba|\ban|\bone|\btwo|\bthree)\s*(ml|millilit(?:re|er)s?|l|lit(?:re|er)s?|glass(?:es)?|cups?|bottles?)\s*(?:of\s+)?water\b/gi;

function water(t: string): number | null {
  // "500 ml water", "2 glasses of water", "1.5 l water", "drank a glass of water"
  const m = t.match(/(\d+(?:[.,]\d+)?|\ba|\ban|\bone|\btwo|\bthree)\s*(ml|millilit(?:re|er)s?|l|lit(?:re|er)s?|glass(?:es)?|cups?|bottles?)\s*(?:of\s+)?water\b/i);
  if (!m) return null;
  const words: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3 };
  const n = words[m[1].toLowerCase()] ?? num(m[1]);
  const unit = m[2].toLowerCase();
  const ml = unit.startsWith("m") ? n : unit === "l" || unit.startsWith("lit") ? n * 1000 : unit.startsWith("glass") || unit.startsWith("cup") ? n * 250 : n * 500;
  return ml > 0 && ml <= 5000 ? Math.round(ml) : null;
}

function weight(t: string): number | null {
  const m = t.match(/\b(?:weigh(?:ed|s|ing)?|weight(?:\s+(?:is|was|today))?|scale\s+(?:says|said))\s*(?:is|was|in at|at|:)?\s*(\d{2,3}(?:[.,]\d+)?)\s*(kg|kgs|kilos?|lbs?|pounds)?\b/i);
  if (!m) return null;
  const n = num(m[1].replace(",", "."));
  const kg = m[2] && /^(lb|lbs|pound)/i.test(m[2]) ? n * 0.45359237 : n;
  return kg >= 25 && kg <= 300 ? Math.round(kg * 10) / 10 : null;
}

function steps(t: string): number | null {
  const m = t.match(/(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*steps\b/i);
  if (!m) return null;
  const n = num(m[1]) * (m[2] ? 1000 : 1);
  return n >= 50 && n <= 100000 ? Math.round(n) : null;
}

function sleep(t: string): number | null {
  const m = t.match(/\bslept\s*(?:for\s*)?(\d{1,2}(?:[.,]\d+)?)\s*(h|hrs?|hours?)\b/i);
  if (!m) return null;
  const h = num(m[1].replace(",", "."));
  return h > 0 && h <= 16 ? h : null;
}

const MEALS: [RegExp, MealType][] = [
  [/\bbreakfast\b/i, "breakfast"],
  [/\blunch\b/i, "lunch"],
  [/\b(dinner|supper)\b/i, "dinner"],
  [/\bsnacks?\b/i, "snack"],
];

/** A food log: starts like "had …", "ate …", "log …", or mentions a meal with food words. */
function food(t: string): { text: string; meal: MealType | null } | null {
  const start = /^(?:i\s+|just\s+|i\s+just\s+)?(?:had|ate|eaten|have had|drank|log(?:ged)?|add(?:ed)?|for\s+(?:breakfast|lunch|dinner|supper|snack))\b/i;
  if (!start.test(t)) return null;
  const meal = MEALS.find(([re]) => re.test(t))?.[1] ?? null;
  // What's left after the opening words and any "for lunch" is the food.
  const text = t
    .replace(start, "")
    .replace(/\b(?:for|at|as|in)\s+(?:my\s+)?(?:breakfast|lunch|dinner|supper|snacks?)\b/gi, "")
    .replace(/\b(?:today|this morning|tonight|just now)\b/gi, "")
    .replace(/^[\s:,-]+|[\s.,!]+$/g, "")
    .trim();
  return text.length >= 2 ? { text, meal } : null;
}

export function detectIntent(message: string): ChatIntent | null {
  const t = message.trim();
  if (!t || t.length > 300 || QUESTION.test(t)) return null;
  const w = water(t);
  const f = food(t);
  if (w !== null) {
    // "Had idli and a glass of water" is a meal; "drank 2 glasses of water" is just water.
    const other = (f?.text ?? "")
      .replace(WATER_PHRASE, "")
      .replace(/\b(and|with|plus)\b/gi, "")
      .replace(/[\s,]+/g, "");
    if (!other) return { kind: "water", ml: w };
  }
  const kg = weight(t);
  if (kg !== null) return { kind: "weight", kg };
  const s = steps(t);
  if (s !== null) return { kind: "steps", steps: s };
  const h = sleep(t);
  if (h !== null) return { kind: "sleep", hours: h };
  if (f) return { kind: "food", ...f };
  return null;
}
