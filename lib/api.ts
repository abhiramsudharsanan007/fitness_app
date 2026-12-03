// ─────────────────────────────────────────────
//  Frontend API client — the app talks ONLY to our backend.
//  No third-party API keys ever live in the app bundle.
// ─────────────────────────────────────────────
import { getApiBaseUrl } from "../constants/api";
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
  const token = useStore.getState().token;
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
    if (res.status === 401 || res.status === 403) useStore.getState().signOut();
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

/** Turn "2 eggs and toast" into calories and macros (AI on the server). */
export const parseFood = (description: string) =>
  apiRequest<ParsedFood>("/api/food/parse", {
    method: "POST",
    body: JSON.stringify({ description }),
  });

export const login = (email: string, password: string, name?: string, register = false) =>
  apiRequest<{ token: string; user: { email: string; profile?: { name?: string } } }>(
    register ? "/api/auth/register" : "/api/auth/login",
    { method: "POST", body: JSON.stringify(register ? { email, password, name } : { email, password }) },
  );
