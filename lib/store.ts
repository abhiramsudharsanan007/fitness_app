// ─────────────────────────────────────────────
//  App state — saved on the device (localStorage on web, AsyncStorage on
//  phones), so a refresh never logs you out or loses data.
//  Phase 2 will sync this to Supabase; the shapes here are the data model.
// ─────────────────────────────────────────────
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { todayKey } from "./date";
import { computeTargets, Sex, Targets, workoutVolume, WorkoutSet } from "./health";

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  height: number; // cm
  weight: number; // kg (latest)
  goalWeight: number;
  goalDays: number;
  activityLevel: number;
}

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export interface FoodItem {
  name: string;
  qty: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

export interface FoodEntry {
  id: string;
  date: string;
  time: string;
  meal: MealType;
  name: string;
  items: FoodItem[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  /** "ai" for estimates, "manual" when typed in. */
  source?: "ai" | "manual";
}

export interface DayLog {
  steps?: number;
  waterMl?: number;
  sleepHours?: number;
  /** Activity outside logged workouts (walks, sport, yoga), in minutes. */
  activeMinutes?: number;
}

export interface ExerciseEntry {
  id: string;
  name: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  date: string;
  startedAt: number; // epoch ms
  durationSec: number;
  exercises: ExerciseEntry[];
  volume: number;
}

export interface ActiveWorkout {
  startedAt: number;
  exercises: ExerciseEntry[];
}

export interface WeightEntry {
  date: string;
  kg: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "coach";
  text: string;
  imageUri?: string;
  at: number;
}

export interface Settings {
  appearance: "system" | "light" | "dark";
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const DEFAULT_TARGETS: Targets = {
  kcal: 2200,
  protein: 130,
  carbs: 250,
  fat: 70,
  waterMl: 2500,
  steps: 8000,
  sleepHours: 8,
};

interface State {
  // session
  token: string | null;
  email: string | null;
  onboarded: boolean;
  signIn: (token: string, email: string, name?: string) => void;
  signOut: () => void;

  // profile & goals
  profile: Profile;
  targets: Targets;
  completeOnboarding: (p: Profile) => void;
  updateProfile: (p: Partial<Profile>) => void;
  setTargets: (t: Partial<Targets>) => void;

  // daily logs
  days: Record<string, DayLog>;
  updateDay: (date: string, patch: DayLog) => void;
  addWater: (ml: number, date?: string) => void;

  // food
  meals: FoodEntry[];
  addMeal: (m: Omit<FoodEntry, "id">) => void;
  removeMeal: (id: string) => void;
  updateMeal: (id: string, patch: Partial<Omit<FoodEntry, "id">>) => void;

  // body
  weights: WeightEntry[];
  logWeight: (kg: number, date?: string) => void;

  // training
  workouts: Workout[];
  activeWorkout: ActiveWorkout | null;
  startWorkout: () => void;
  addExercise: (name: string) => void;
  removeExercise: (exerciseId: string) => void;
  addSet: (exerciseId: string) => void;
  updateSet: (exerciseId: string, index: number, patch: Partial<WorkoutSet>) => void;
  removeSet: (exerciseId: string, index: number) => void;
  finishWorkout: () => Workout | null;
  discardWorkout: () => void;
  removeWorkout: (id: string) => void;

  // coach
  chat: ChatMessage[];
  addChat: (m: Omit<ChatMessage, "id" | "at">) => void;
  clearChat: () => void;

  settings: Settings;
  setSettings: (s: Partial<Settings>) => void;
}

const EMPTY_PROFILE: Profile = {
  name: "",
  sex: "male",
  age: 0,
  height: 0,
  weight: 0,
  goalWeight: 0,
  goalDays: 90,
  activityLevel: 1.55,
};

const initialData = {
  onboarded: false,
  profile: EMPTY_PROFILE,
  targets: DEFAULT_TARGETS,
  days: {} as Record<string, DayLog>,
  meals: [] as FoodEntry[],
  weights: [] as WeightEntry[],
  workouts: [] as Workout[],
  activeWorkout: null as ActiveWorkout | null,
  chat: [] as ChatMessage[],
};

const mapExercise = (
  w: ActiveWorkout | null,
  id: string,
  fn: (e: ExerciseEntry) => ExerciseEntry,
): ActiveWorkout | null =>
  w ? { ...w, exercises: w.exercises.map((e) => (e.id === id ? fn(e) : e)) } : w;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      token: null,
      email: null,
      ...initialData,
      settings: { appearance: "system" },

      signIn: (token, email, name) =>
        set((s) => {
          // A different account on this device starts with a clean slate.
          const switching = s.email !== null && s.email !== email;
          const base = switching ? { ...initialData } : {};
          const profile = switching ? EMPTY_PROFILE : s.profile;
          return {
            ...base,
            token,
            email,
            profile: { ...profile, name: profile.name || name || email.split("@")[0] },
          };
        }),
      signOut: () => set({ token: null }),

      completeOnboarding: (p) =>
        set({
          profile: p,
          onboarded: true,
          targets: computeTargets(p),
          weights: [{ date: todayKey(), kg: p.weight }],
        }),
      updateProfile: (patch) =>
        set((s) => {
          const profile = { ...s.profile, ...patch };
          return { profile, targets: { ...s.targets, ...computeTargets(profile) } };
        }),
      setTargets: (t) => set((s) => ({ targets: { ...s.targets, ...t } })),

      updateDay: (date, patch) =>
        set((s) => ({ days: { ...s.days, [date]: { ...s.days[date], ...patch } } })),
      addWater: (ml, date = todayKey()) =>
        set((s) => {
          const cur = s.days[date]?.waterMl ?? 0;
          return { days: { ...s.days, [date]: { ...s.days[date], waterMl: Math.max(0, cur + ml) } } };
        }),

      addMeal: (m) => set((s) => ({ meals: [...s.meals, { ...m, id: uid() }] })),
      removeMeal: (id) => set((s) => ({ meals: s.meals.filter((m) => m.id !== id) })),
      updateMeal: (id, patch) => set((s) => ({ meals: s.meals.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),

      logWeight: (kg, date = todayKey()) =>
        set((s) => {
          const weights = [...s.weights.filter((w) => w.date !== date), { date, kg }].sort((a, b) =>
            a.date.localeCompare(b.date),
          );
          const latest = weights[weights.length - 1];
          const profile = { ...s.profile, weight: latest.kg };
          return { weights, profile, targets: { ...s.targets, ...computeTargets(profile) } };
        }),

      startWorkout: () =>
        set((s) => (s.activeWorkout ? {} : { activeWorkout: { startedAt: Date.now(), exercises: [] } })),
      addExercise: (name) =>
        set((s) => {
          const w = s.activeWorkout ?? { startedAt: Date.now(), exercises: [] };
          // Pre-fill with the numbers used last time for this exercise.
          const last = [...s.workouts]
            .reverse()
            .flatMap((wk) => wk.exercises)
            .find((e) => e.name === name);
          const sets = last?.sets.length
            ? last.sets.map((x) => ({ reps: x.reps, weight: x.weight, done: false }))
            : [{ reps: 10, weight: 0, done: false }];
          return { activeWorkout: { ...w, exercises: [...w.exercises, { id: uid(), name, sets }] } };
        }),
      removeExercise: (id) =>
        set((s) =>
          s.activeWorkout
            ? { activeWorkout: { ...s.activeWorkout, exercises: s.activeWorkout.exercises.filter((e) => e.id !== id) } }
            : {},
        ),
      addSet: (id) =>
        set((s) => ({
          activeWorkout: mapExercise(s.activeWorkout, id, (e) => {
            const prev = e.sets[e.sets.length - 1] ?? { reps: 10, weight: 0 };
            return { ...e, sets: [...e.sets, { reps: prev.reps, weight: prev.weight, done: false }] };
          }),
        })),
      updateSet: (id, index, patch) =>
        set((s) => ({
          activeWorkout: mapExercise(s.activeWorkout, id, (e) => ({
            ...e,
            sets: e.sets.map((x, i) => (i === index ? { ...x, ...patch } : x)),
          })),
        })),
      removeSet: (id, index) =>
        set((s) => ({
          activeWorkout: mapExercise(s.activeWorkout, id, (e) => ({
            ...e,
            sets: e.sets.filter((_, i) => i !== index),
          })),
        })),
      finishWorkout: () => {
        const w = get().activeWorkout;
        if (!w) return null;
        const exercises = w.exercises
          .map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) }))
          .filter((e) => e.sets.length > 0);
        if (exercises.length === 0) {
          set({ activeWorkout: null });
          return null;
        }
        const workout: Workout = {
          id: uid(),
          date: todayKey(),
          startedAt: w.startedAt,
          durationSec: Math.round((Date.now() - w.startedAt) / 1000),
          exercises,
          volume: workoutVolume(exercises),
        };
        set((s) => ({ workouts: [...s.workouts, workout], activeWorkout: null }));
        return workout;
      },
      discardWorkout: () => set({ activeWorkout: null }),
      removeWorkout: (id) => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) })),

      addChat: (m) =>
        set((s) => ({ chat: [...s.chat, { ...m, id: uid(), at: Date.now() }].slice(-60) })),
      clearChat: () => set({ chat: [] }),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    }),
    {
      name: "fitness-store",
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persisted, version) => {
        // v0 came from the previous app and has a different shape.
        if (version < 1) return {} as never;
        const s = persisted as { meals?: (Omit<FoodEntry, "items"> & { items: unknown[] })[] };
        // v1 stored meal items as plain strings, without per-item nutrition.
        if (version < 2 && s.meals) {
          s.meals = s.meals.map((m) => ({
            ...m,
            items: m.items.map((i) =>
              typeof i === "string" ? { name: i, qty: "", kcal: 0, protein: 0, carbs: 0, fat: 0 } : i,
            ),
          }));
        }
        return s as never;
      },
    },
  ),
);

// ── Helpers ──────────────────────────────────
// Note: never pass a selector that builds a new array/object to useStore —
// select the raw slice and derive with useMemo instead.
export function dayTotals(meals: FoodEntry[]) {
  return meals.reduce(
    (t, m) => ({
      kcal: t.kcal + m.kcal,
      protein: t.protein + m.protein,
      carbs: t.carbs + m.carbs,
      fat: t.fat + m.fat,
      fiber: t.fiber + (m.fiber ?? 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );
}

/** Share of calories from each macro (4/4/9 kcal per gram), as fractions summing to 1. */
export function macroSplit(t: { protein: number; carbs: number; fat: number }) {
  const p = t.protein * 4;
  const c = t.carbs * 4;
  const f = t.fat * 9;
  const sum = p + c + f;
  return sum > 0 ? { protein: p / sum, carbs: c / sum, fat: f / sum } : { protein: 0, carbs: 0, fat: 0 };
}
