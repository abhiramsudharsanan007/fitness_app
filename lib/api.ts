// ─────────────────────────────────────────────
//  Frontend API client — the app talks ONLY to our backend.
//  No third-party API keys ever live in the app bundle.
// ─────────────────────────────────────────────
import { getApiBaseUrl } from "../constants/api";
import { accessToken, signOut } from "./auth";
import { useStore } from "./store";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (useStore.getState().demo) {
    throw new ApiError("Create a free account to use AI, food search and scanning. The demo only has sample data.", 403);
  }
  // The GitHub Pages preview has no server behind it (EXPO_PUBLIC_API_URL=none).
  if (process.env.EXPO_PUBLIC_API_URL === "none") {
    throw new ApiError("AI, food search and scanning need the app's server, which this preview doesn't have yet. Everything else works and is saved to your account.", 503);
  }
  const token = await accessToken();
  let res: Response;
  try {
    res = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) void signOut();
    throw new ApiError((body as { error?: string }).error ?? `Request failed (${res.status})`, res.status);
  }
  return body as T;
}

// ── AI (prompts live on the server; the app sends only a short summary) ──

export interface CoachContext {
  profile: { name?: string; sex: "male" | "female"; age: number; heightCm: number; weightKg: number; goalWeightKg: number; goalDays: number };
  diet: { diet: "vegan" | "veg" | "egg" | "nonveg"; meats: string[]; cuisines: string[] } | null;
  targets: { kcal: number; protein: number; waterMl: number; steps: number };
  today: { kcal: number; protein: number; waterMl: number; steps: number };
  week: { workouts: number; lifts: string[]; loggedDays: number; avgKcal: number; avgSleep: number; avgSteps: number; avgMood?: number | null };
  weight: { first: { kg: number; date: string }; last: { kg: number; date: string } } | null;
}

export interface ChatTurn {
  role: "user" | "coach";
  text: string;
}

/** Ask the coach. The server adds the rules and the user's numbers to the prompt. */
export const coachChat = (req: { message: string; history: ChatTurn[]; context: CoachContext; image?: { data: string; mime: string } }) =>
  apiRequest<{ reply: string }>("/api/coach/chat", { method: "POST", body: JSON.stringify(req) }).then((r) => r.reply);

export interface CoachPlanDay {
  weekday: number;
  rest?: boolean;
  title: string;
  exercises: { name: string; sets: number; reps: string }[];
}

/** A training week from the coach. The server checks and completes it (7 days). */
export const coachPlan = (req: {
  days: number;
  weekday?: number;
  equipment: "gym" | "dumbbells" | "none";
  goal?: string;
  experience?: string;
  request?: string;
  context: CoachContext;
}) => apiRequest<{ days: CoachPlanDay[] }>("/api/coach/plan", { method: "POST", body: JSON.stringify(req) });

interface PeriodFacts {
  foodDays: number;
  avgKcal: number;
  avgProtein: number;
  workouts: number;
  volume: number;
  avgSteps: number;
  avgSleep: number;
  avgWaterL: number;
  weightStart?: number | null;
  weightEnd?: number | null;
  perfectDays: number;
}

export interface WeeklyFacts {
  goal: { weightKg: number; goalWeightKg: number };
  targets: { kcal: number; protein: number; steps: number; sleepHours: number };
  week: PeriodFacts;
  previous: Pick<PeriodFacts, "avgKcal" | "avgProtein" | "workouts">;
  lifts: string[];
}

/** A short written review of the last 7 days. */
export const weeklyReview = (facts: WeeklyFacts) =>
  apiRequest<{ text: string }>("/api/insights/weekly-review", { method: "POST", body: JSON.stringify(facts) }).then((r) => r.text);

export interface Exercise {
  id: string;
  name: string;
  target: string;
  bodyPart: string;
  equipment: string;
  level?: string;
  category?: string;
  secondaryMuscles: string[];
  instructions: string[];
  gifUrl: string | null;
  images?: string[];
}

export const searchExercises = (name: string) =>
  apiRequest<Exercise[]>(`/api/exercises?name=${encodeURIComponent(name)}`);

export const getExercisesByMuscle = (muscle: string) =>
  apiRequest<Exercise[]>(`/api/exercises?muscle=${encodeURIComponent(muscle)}`);

export interface ParsedFoodItem {
  name: string;
  qty: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface ParsedFood {
  name: string;
  meal: "breakfast" | "lunch" | "dinner" | "snack";
  items: ParsedFoodItem[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

/** Turn "2 eggs and toast" (and/or a photo) into per-item calories and macros (AI on the server). */
export const parseFood = (description: string, image?: { data: string; mime: string }) =>
  apiRequest<ParsedFood>("/api/food/parse", {
    method: "POST",
    body: JSON.stringify({ description, hour: new Date().getHours(), ...(image ? { image } : {}) }),
  });

/** Correct an estimate in words ("it was paneer, not chicken"). Text only: the photo isn't sent again. */
export const fixFood = ({ name, meal, items }: Pick<ParsedFood, "name" | "meal"> & { items: (Omit<ParsedFoodItem, "fiber"> & { fiber?: number })[] }, correction: string) =>
  apiRequest<ParsedFood>("/api/food/fix", {
    method: "POST",
    body: JSON.stringify({
      name,
      meal,
      correction,
      items: items.map((i) => ({ name: i.name, qty: i.qty, kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat, fiber: i.fiber ?? 0 })),
    }),
  });

export interface BarcodeProduct {
  code: string;
  name: string;
  brand: string;
  quantity: string;
  servingSize: string;
  servingGrams: number | null;
  image: string | null;
  per100: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  /** Where the numbers come from. Barcode lookups are Open Food Facts. */
  source?: "off" | "usda" | "local";
}

/** Packaged food from Open Food Facts, via our backend. */
export const lookupBarcode = (code: string) =>
  apiRequest<BarcodeProduct>(`/api/food/barcode/${encodeURIComponent(code.replace(/\D/g, ""))}`).then((p) => ({ ...p, source: "off" as const }));

export type FoodResult = BarcodeProduct & { id: string };

/** Generic foods (USDA) and branded products (Open Food Facts). No AI. */
export const searchFoods = (q: string) =>
  apiRequest<{ results: FoodResult[]; partial: boolean }>(`/api/food/search?q=${encodeURIComponent(q.trim())}`);

export interface ServerStatus {
  ok: boolean;
  aiModel: string;
  aiReady: boolean;
  aiFallback: boolean;
}

/** Public status of the backend and its AI providers (no secrets). */
export async function serverStatus(): Promise<ServerStatus | null> {
  try {
    const r = await fetch(`${getApiBaseUrl()}/api/health`);
    return r.ok ? ((await r.json()) as ServerStatus) : null;
  } catch {
    return null;
  }
}
