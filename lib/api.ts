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

export interface AIOptions {
  /** Base64 image (no data: prefix) for vision requests. */
  image?: { data: string; mime?: string };
  /** Ask the model for strict JSON output. */
  json?: boolean;
  temperature?: number;
  /** Hard cap on response length — keep small to save quota. */
  maxTokens?: number;
}

/** Generate text with the server-side AI (Gemini, with Groq fallback). */
export async function aiGenerate(prompt: string, opts: AIOptions = {}): Promise<string> {
  const { text } = await apiRequest<{ text: string }>("/api/ai/generate", {
    method: "POST",
    body: JSON.stringify({ prompt, ...opts }),
  });
  return text;
}

/** Parse the first JSON object from an AI reply (tolerates ``` fences). */
export function parseAIJson<T>(raw: string): T {
  const cleaned = raw.replace(/```json|```/g, "").trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e === -1) throw new Error("AI returned an unexpected format");
  return JSON.parse(cleaned.slice(s, e + 1)) as T;
}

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
    body: JSON.stringify({ description, ...(image ? { image } : {}) }),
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
