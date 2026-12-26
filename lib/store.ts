// ─────────────────────────────────────────────
//  App state — saved on the device (localStorage on web, AsyncStorage on
//  phones), so a refresh never logs you out or loses data.
//  Phase 2 will sync this to Supabase; the shapes here are the data model.
// ─────────────────────────────────────────────
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { LiftLine } from "./chat-workout";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { todayKey } from "./date";
import type { FoodPrefs } from "./meals";
import type { Snapshot } from "./sync-rows";
import { computeTargets, plannedSetSeconds, Sex, Targets, workoutVolume, WorkoutSet } from "./health";
import { plainName } from "@/backend/lib/exercise-names";
import { suggestNext } from "./overload";
import type { ChecklistSettings } from "./checklist";
import type { SavedTiles } from "./today-layout";
import { DayExtra, EMPTY_HEALTH, HealthProfile } from "./health-hub";
import { startReps, EMPTY_PLAN, PlanExercise, TrainingPlan } from "./plan";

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
  /** Portion multiplier the user set (1 = as estimated). */
  factor?: number;
  /** The original estimate, kept so portion changes don't compound rounding. */
  base?: { qty: string; kcal: number; protein: number; carbs: number; fat: number; fiber?: number };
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
  /** Where the numbers came from. */
  source?: "ai" | "photo" | "barcode" | "search" | "manual" | "suggestion";
}

export interface DayLog extends DayExtra {
  steps?: number;
  waterMl?: number;
  sleepHours?: number;
  /** Activity outside logged workouts (walks, sport, yoga), in minutes. */
  activeMinutes?: number;
  /** How the day felt, 1 (rough) to 5 (great). */
  mood?: number;
  /** When they went to bed and woke up, "HH:MM" (the night before this day). */
  bedTime?: string;
  wakeTime?: string;
}

/** The numeric day fields (imports and charts work with these). */
export type DayField = "steps" | "waterMl" | "sleepHours" | "activeMinutes" | "mood";
/** Which app a day's value came from, e.g. { steps: "Samsung Health" }. Absent = typed in here. */
export type DaySources = Partial<Record<DayField, string>>;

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

/** A saved plan ("Push day"): exercises with the sets to aim for. */
export interface Routine {
  id: string;
  name: string;
  exercises: { name: string; sets: Omit<WorkoutSet, "done">[] }[];
}
export const MAX_ROUTINES = 30;

export interface ActiveWorkout {
  startedAt: number;
  exercises: ExerciseEntry[];
  title?: string;
  routineOccurrence?: { id: string; date: string };
  guide?: { exerciseId: string; setIndex: number; progress: number; pace?: number };
  /** When the rest between sets ends (ms). Kept here so a refresh doesn't lose it. */
  restEndsAt?: number;
  /** The set just saved from the guide, and how it was before (for Undo), while the between-sets panel shows. */
  justSaved?: { exerciseId: string; setIndex: number; before: WorkoutSet };
}

export interface WeightEntry {
  date: string;
  kg: number;
}

/** Something a chat message offers to log, waiting for the user's tap (components/coach/LogCard.tsx). */
export type ChatAction = (
  | { kind: "water"; ml: number }
  | { kind: "weight"; kg: number }
  | { kind: "steps"; steps: number }
  | { kind: "sleep"; hours: number }
  | { kind: "food"; meal: MealType; name: string; items: FoodItem[]; kcal: number; protein: number; carbs: number; fat: number; fiber?: number }
  /** Lifts from "bench press 3x10 60 kg" (logged as a finished workout), or an activity's minutes. */
  | { kind: "workout"; lifts: LiftLine[]; minutes: number | null; label: string | null; fromCoach?: boolean }
) & { status: "pending" | "logged" | "dismissed"; date: string };

export interface ChatMessage {
  id: string;
  role: "user" | "coach";
  text: string;
  imageUri?: string;
  at: number;
  action?: ChatAction;
}

export interface WeeklyReview {
  /** First day (YYYY-MM-DD) of the 7 days it covers. */
  from: string;
  text: string;
  at: number;
}

export interface Settings {
  appearance: "system" | "light" | "dark";
  focus?: "strength" | "movement" | "sleep";
  routineRules?: import("./routine-rules").RoutineRule[];
  routineHandled?: Record<string, string>;
  routineSnoozed?: Record<string, { date: string; until: number }>;
  /** The first-week checklist on Today was finished or dismissed. */
  checklistHidden?: boolean;
  /** The day (YYYY-MM-DD) the all-rings-closed confetti last played. */
  celebratedOn?: string;
  /** Body weight shown and entered in kilograms (default) or pounds. */
  weightUnit?: "kg" | "lb";
  /** The smart calorie target updates itself weekly (lib/target-auto.ts). */
  autoTarget?: boolean;
  /** When it last did, YYYY-MM-DD. */
  autoTargetOn?: string;
  /** Today's tiles as the user arranged them (lib/today-layout.ts). */
  tiles?: SavedTiles;
  /** The Monday of the last weekly check-in opened or waved away (lib/weekly.ts). */
  recapSeen?: string;
  /** The daily checklist: goals switched off and the user's habits (lib/checklist.ts). */
  checklist?: ChecklistSettings;
  /** Daily reminders, times as HH:MM (lib/reminders-plan.ts). */
  reminders?: Reminders;
}

export interface Reminders {
  checkin?: string;
  meds?: string;
  bedtime?: string;
  /** Every two hours from 10:00 to 20:00. */
  water?: boolean;
}

export interface HealthConnectState {
  /** The user connected it and hasn't switched it off. */
  on: boolean;
  /** When the last read finished. */
  syncedAt: number | null;
  /**
   * When the last full 30-day read finished. Other apps (Samsung Health) often
   * write their history into Health Connect later, in batches, so the whole
   * month is read again once a day and whenever the user taps Update now.
   */
  fullAt?: number | null;
  /** Data types allowed in Health Connect, e.g. ["Steps", "SleepSession"]. */
  types?: string[];
  /** Reading in the background was allowed too. */
  background?: boolean;
  /** What the last read brought in, or why it failed. */
  note?: string;
  error?: boolean;
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function createSession(
  exercises: { name: string; sets: Omit<WorkoutSet, "done">[] }[] = [],
  title?: string,
  routineOccurrence?: ActiveWorkout["routineOccurrence"],
): ActiveWorkout {
  return {
    startedAt: Date.now(),
    title,
    routineOccurrence,
    exercises: exercises.map(({ name, sets }) => ({ id: uid(), name, sets: sets.map((item) => ({ ...item, done: false })) })),
  };
}

const DEFAULT_TARGETS: Targets = {
  kcal: 2200,
  protein: 130,
  carbs: 250,
  fat: 70,
  waterMl: 2500,
  steps: 8000,
  sleepHours: 8,
};

export interface State {
  // session
  /** Supabase access token, sent to our backend for AI and food lookups. */
  token: string | null;
  email: string | null;
  /** Supabase user id; the device's data belongs to this account. */
  userId: string | null;
  onboarded: boolean;
  signIn: (session: { token: string; email: string; userId: string; name?: string }) => void;
  /** A refreshed access token for the same account. */
  setToken: (token: string) => void;
  signOut: () => void;
  /** Wipe every log, goal and preference on this device; stay signed in. */
  resetData: () => void;
  /** Exploring with sample data (lib/demo.ts): nothing is synced or sent. */
  demo: boolean;
  startDemo: (data: Partial<State>) => void;

  // profile & goals
  profile: Profile;
  targets: Targets;
  completeOnboarding: (p: Profile) => void;
  updateProfile: (p: Partial<Profile>) => void;
  setTargets: (t: Partial<Targets>) => void;
  /** Use measured maintenance calories (adaptive target), or undefined to go back to the formula. */
  setMeasuredTdee: (tdee: number | undefined) => void;

  // daily logs
  days: Record<string, DayLog>;
  daySources: Record<string, DaySources>;
  updateDay: (date: string, patch: DayLog) => void;
  addWater: (ml: number, date?: string) => void;

  // food
  meals: FoodEntry[];
  /** Returns the new meal's id. */
  addMeal: (m: Omit<FoodEntry, "id">) => string;
  removeMeal: (id: string) => void;
  updateMeal: (id: string, patch: Partial<Omit<FoodEntry, "id">>) => void;
  /** Meal names (lower-case) pinned to Quick add. */
  favorites: string[];
  toggleFavorite: (name: string) => void;
  /** What the user eats, for meal ideas. null until they say. */
  foodPrefs: FoodPrefs | null;
  setFoodPrefs: (p: FoodPrefs | null) => void;
  /** Hide one meal idea ("Not for me"), or bring them all back with null. */
  hideIdea: (id: string | null) => void;

  // body
  weights: WeightEntry[];
  logWeight: (kg: number, date?: string) => void;
  removeWeight: (date: string) => void;

  // imports (e.g. Samsung Health export). Existing values win unless `overwrite`.
  importData: (
    data: { days?: Record<string, DayLog>; weights?: WeightEntry[] },
    overwrite?: boolean,
    source?: string,
  ) => { days: number; weights: number; skipped: number };
  lastImport: { source: string; at: number; days: number; weights: number } | null;
  setLastImport: (v: State["lastImport"]) => void;
  /**
   * Health Connect on this phone (Android app only). Kept on the device, not
   * synced: the readings it brings in sync like any other day values.
   */
  healthConnect: HealthConnectState;
  setHealthConnect: (patch: Partial<HealthConnectState>) => void;
  /** Medicines, Medical ID and fasting (lib/health-hub.ts). Synced on the profile. */
  health: HealthProfile;
  setHealth: (patch: Partial<HealthProfile>) => void;
  /** The workout planner (lib/plan.ts). Synced on the profile. */
  plan: TrainingPlan;
  setPlan: (update: (p: TrainingPlan) => TrainingPlan) => void;
  /** Start a workout from planned exercises, keeping any history-based targets. */
  startPlanned: (exercises: PlanExercise[], title?: string) => void;

  weeklyReview: WeeklyReview | null;
  setWeeklyReview: (r: WeeklyReview | null) => void;

  // training
  workouts: Workout[];
  activeWorkout: ActiveWorkout | null;
  startWorkout: () => void;
  /** Start a session with the same exercises and numbers as a past workout. */
  repeatWorkout: (w: Workout) => void;
  routines: Routine[];
  /** Save exercises as a routine (replacing one with the same name). */
  saveRoutine: (name: string, exercises: ExerciseEntry[], id?: string) => void;
  removeRoutine: (id: string) => void;
  startRoutine: (r: Routine, occurrence?: ActiveWorkout["routineOccurrence"]) => void;
  setWorkoutGuide: (guide: ActiveWorkout["guide"]) => void;
  /** Rest timer and the between-sets panel. */
  setBetweenSets: (patch: Pick<ActiveWorkout, "restEndsAt" | "justSaved">) => void;
  addExercise: (name: string) => void;
  removeExercise: (exerciseId: string) => void;
  addSet: (exerciseId: string) => void;
  /** Replace an exercise's sets (the lifting coach's "Use these"). */
  setSets: (exerciseId: string, sets: { reps: number; weight: number }[]) => void;
  updateSet: (exerciseId: string, index: number, patch: Partial<WorkoutSet>) => void;
  removeSet: (exerciseId: string, index: number) => void;
  finishWorkout: () => Workout | null;
  discardWorkout: () => void;
  removeWorkout: (id: string) => void;
  /** Save a finished workout typed in elsewhere (the Coach chat). Returns its id. */
  addWorkout: (w: Omit<Workout, "id" | "volume">) => string;

  // coach
  chat: ChatMessage[];
  addChat: (m: Omit<ChatMessage, "id" | "at">) => void;
  /** Change a chat message's log action (logged, dismissed, a different meal). */
  updateChatAction: (id: string, patch: Partial<ChatAction>) => void;
  clearChat: () => void;

  settings: Settings;
  setSettings: (s: Partial<Settings>) => void;

  /**
   * What the server held at the last sync (lib/sync.ts). Kept with the data
   * it describes, so wiping the data (another account signing in) always
   * wipes this too and can never be mistaken for deletions.
   */
  syncSnap: Snapshot | null;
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
  daySources: {} as Record<string, DaySources>,
  meals: [] as FoodEntry[],
  favorites: [] as string[],
  routines: [] as Routine[],
  foodPrefs: null as FoodPrefs | null,
  weights: [] as WeightEntry[],
  lastImport: null as State["lastImport"],
  healthConnect: { on: false, syncedAt: null } as HealthConnectState,
  health: EMPTY_HEALTH as HealthProfile,
  plan: EMPTY_PLAN as TrainingPlan,
  weeklyReview: null as WeeklyReview | null,
  workouts: [] as Workout[],
  activeWorkout: null as ActiveWorkout | null,
  chat: [] as ChatMessage[],
  syncSnap: null as Snapshot | null,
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
      userId: null,
      ...initialData,
      settings: { appearance: "system" },

      signIn: ({ token, email, userId, name }) =>
        set((s) => {
          // A different account on this device starts with a clean slate.
          // (Data saved before accounts moved to Supabase has no user id yet:
          // it stays if the email matches, and is uploaded on the first sync.)
          const switching = (s.userId !== null && s.userId !== userId) || (s.email !== null && s.email !== email);
          const base = switching ? { ...initialData } : {};
          const profile = switching ? EMPTY_PROFILE : s.profile;
          return {
            ...base,
            token,
            email,
            userId,
            profile: { ...profile, name: profile.name || name || email.split("@")[0] },
          };
        }),
      setToken: (token) => set({ token }),
      resetData: () => set({ ...initialData, activeWorkout: null }),
      demo: false,
      startDemo: (data) => set({ ...initialData, ...data, token: "demo", email: "Sample data", userId: null, demo: true }),
      // Leaving the demo also clears its sample data.
      signOut: () => set((s) => (s.demo ? { ...initialData, token: null, email: null, demo: false } : { token: null })),

      completeOnboarding: (p) =>
        set({
          profile: p,
          onboarded: true,
          targets: computeTargets(p),
          weights: p.weight > 0 ? [{ date: todayKey(), kg: p.weight }] : [],
        }),
      updateProfile: (patch) =>
        set((s) => {
          const profile = { ...s.profile, ...patch };
          return { profile, targets: { ...s.targets, ...computeTargets(profile, s.targets.measuredTdee) } };
        }),
      setTargets: (t) => set((s) => ({ targets: { ...s.targets, ...t } })),
      setMeasuredTdee: (measured) =>
        set((s) => {
          const t = computeTargets(s.profile, measured);
          // Only the energy targets change; the user's step, sleep and water goals stay.
          return { targets: { ...s.targets, kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, measuredTdee: measured } };
        }),

      updateDay: (date, patch) =>
        set((s) => ({
          days: { ...s.days, [date]: { ...s.days[date], ...patch } },
          daySources: clearSources(s.daySources, date, Object.keys(patch) as DayField[]),
        })),
      addWater: (ml, date = todayKey()) =>
        set((s) => {
          const cur = s.days[date]?.waterMl ?? 0;
          return {
            days: { ...s.days, [date]: { ...s.days[date], waterMl: Math.max(0, cur + ml) } },
            daySources: clearSources(s.daySources, date, ["waterMl"]),
          };
        }),

      addMeal: (m) => {
        const id = uid();
        set((s) => ({ meals: [...s.meals, { ...m, id }] }));
        return id;
      },
      removeMeal: (id) => set((s) => ({ meals: s.meals.filter((m) => m.id !== id) })),
      updateMeal: (id, patch) => set((s) => ({ meals: s.meals.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      toggleFavorite: (name) =>
        set((s) => {
          const k = name.trim().toLowerCase();
          return { favorites: s.favorites.includes(k) ? s.favorites.filter((f) => f !== k) : [...s.favorites, k] };
        }),

      logWeight: (kg, date = todayKey()) =>
        set((s) => {
          const weights = [...s.weights.filter((w) => w.date !== date), { date, kg }].sort((a, b) =>
            a.date.localeCompare(b.date),
          );
          const latest = weights[weights.length - 1];
          const profile = { ...s.profile, weight: latest.kg };
          return { weights, profile, targets: { ...s.targets, ...computeTargets(profile, s.targets.measuredTdee) } };
        }),

      removeWeight: (date) =>
        set((s) => {
          const weights = s.weights.filter((w) => w.date !== date);
          const latest = weights[weights.length - 1];
          if (!latest) return { weights };
          const profile = { ...s.profile, weight: latest.kg };
          return { weights, profile, targets: { ...s.targets, ...computeTargets(profile, s.targets.measuredTdee) } };
        }),

      importData: (data, overwrite = false, source) => {
        let dayCount = 0;
        let weightCount = 0;
        let skipped = 0;
        set((s) => {
          const days = { ...s.days };
          const daySources = { ...s.daySources };
          for (const [k, patch] of Object.entries(data.days ?? {})) {
            const cur = days[k] ?? {};
            const merged: DayLog = { ...cur };
            const src: DaySources = { ...daySources[k] };
            let changed = false;
            for (const [field, value] of Object.entries(patch) as [DayField, number][]) {
              if (value === undefined || value === null) continue;
              // Bed and wake times go with the sleep hours (below), not on their own.
              if ((field as string) === "bedTime" || (field as string) === "wakeTime") continue;
              // A value from the same app is always refreshed by a newer export.
              if (overwrite || cur[field] === undefined || cur[field] === 0 || (source && src[field] === source)) {
                merged[field] = value;
                if (source) src[field] = source;
                changed = true;
              } else skipped++;
            }
            const sleepTaken = source ? src.sleepHours === source : merged.sleepHours === patch.sleepHours;
            if (patch.sleepHours !== undefined && sleepTaken && (patch.bedTime || patch.wakeTime)) {
              merged.bedTime = patch.bedTime;
              merged.wakeTime = patch.wakeTime;
            }
            if (changed) {
              days[k] = merged;
              daySources[k] = src;
              dayCount++;
            }
          }
          const byDate = new Map(s.weights.map((w) => [w.date, w]));
          for (const w of data.weights ?? []) {
            if (!overwrite && byDate.has(w.date)) continue;
            byDate.set(w.date, w);
            weightCount++;
          }
          const weights = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
          const latest = weights[weights.length - 1];
          const profile = latest ? { ...s.profile, weight: latest.kg } : s.profile;
          return { days, daySources, weights, profile };
        });
        return { days: dayCount, weights: weightCount, skipped };
      },
      setLastImport: (v) => set({ lastImport: v }),
      setHealthConnect: (patch) => set((s) => ({ healthConnect: { ...s.healthConnect, ...patch } })),
      setHealth: (patch) => set((s) => ({ health: { ...s.health, ...patch } })),
      setPlan: (update) => set((s) => ({ plan: update(s.plan) })),
      startPlanned: (planned, title) =>
        set((s) => {
          if (s.activeWorkout || !planned.length) return {};
          const exercises = planned.map((e) => {
            const next = suggestNext(e.name, s.workouts);
            const durationSec = plannedSetSeconds(e.reps);
            const sets = Array.from({ length: e.sets }, (_, i) => ({
              reps: durationSec ? 0 : startReps(e.reps, next?.sets[i]?.reps ?? next?.sets.at(-1)?.reps),
              weight: durationSec ? 0 : next?.sets[i]?.weight ?? next?.sets.at(-1)?.weight ?? 0,
              ...(durationSec ? { durationSec } : {}),
            }));
            return { name: e.name, sets };
          });
          return { activeWorkout: createSession(exercises, title) };
        }),
      setWeeklyReview: (r) => set({ weeklyReview: r }),

      startWorkout: () =>
        set((s) => (s.activeWorkout ? {} : { activeWorkout: createSession() })),
      repeatWorkout: (w) =>
        set((s) =>
          s.activeWorkout
            ? {}
            : { activeWorkout: createSession(w.exercises) },
        ),
      saveRoutine: (name, exercises, id) =>
        set((s) => {
          const clean = name.trim().slice(0, 40);
          if (!clean || !exercises.length) return {};
          const routine: Routine = {
            id: id ?? s.routines.find((r) => r.name.toLowerCase() === clean.toLowerCase())?.id ?? uid(),
            name: clean,
            exercises: exercises.slice(0, 20).map((e) => ({ name: e.name, sets: e.sets.slice(0, 12).map(({ reps, weight, durationSec }) => ({ reps, weight, ...(durationSec !== undefined ? { durationSec } : {}) })) })),
          };
          return { routines: [routine, ...s.routines.filter((r) => r.id !== routine.id)].slice(0, MAX_ROUTINES) };
        }),
      removeRoutine: (id) => set((s) => ({
        routines: s.routines.filter((r) => r.id !== id),
        settings: { ...s.settings, routineRules: s.settings.routineRules?.filter((rule) => rule.workoutId !== id) },
      })),
      startRoutine: (r, occurrence) =>
        set((s) =>
          s.activeWorkout
            ? {}
            : { activeWorkout: createSession(r.exercises, r.name, occurrence) },
        ),
      setWorkoutGuide: (guide) => set((s) => s.activeWorkout ? { activeWorkout: { ...s.activeWorkout, guide } } : {}),
      setBetweenSets: (patch) => set((s) => (s.activeWorkout ? { activeWorkout: { ...s.activeWorkout, ...patch } } : {})),
      addExercise: (raw) =>
        set((s) => {
          const w = s.activeWorkout ?? createSession();
          // Library picks are saved under their plain name ("Bench press"),
          // the one history, routines and the plan already use.
          const name = plainName(raw);
          // Pre-fill with today's target from the lifting coach (lib/overload),
          // which builds on the numbers used last time. New: 3 sets of 10.
          const next = suggestNext(name, s.workouts);
          const sets = next
            ? next.sets.map((x) => ({ reps: x.reps, weight: x.weight, done: false }))
            : Array.from({ length: 3 }, () => ({ reps: 10, weight: 0, done: false }));
          return { activeWorkout: { ...w, exercises: [...w.exercises, { id: uid(), name, sets }] } };
        }),
      removeExercise: (id) =>
        set((s) =>
          s.activeWorkout
            ? { activeWorkout: { ...s.activeWorkout, exercises: s.activeWorkout.exercises.filter((e) => e.id !== id) } }
            : {},
        ),
      setSets: (id, sets) =>
        set((s) => ({
          activeWorkout: mapExercise(s.activeWorkout, id, (e) => ({ ...e, sets: sets.map((x) => ({ reps: x.reps, weight: x.weight, done: false })) })),
        })),
      addSet: (id) =>
        set((s) => ({
          activeWorkout: mapExercise(s.activeWorkout, id, (e) => {
            const prev = e.sets[e.sets.length - 1] ?? { reps: 10, weight: 0 };
            return { ...e, sets: [...e.sets, { ...prev, done: false }] };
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
        const occurrence = w.routineOccurrence;
        set((s) => ({
          workouts: [...s.workouts, workout],
          activeWorkout: null,
          ...(occurrence && { settings: { ...s.settings, routineHandled: { ...s.settings.routineHandled, [occurrence.id]: occurrence.date } } }),
        }));
        return workout;
      },
      discardWorkout: () => set({ activeWorkout: null }),
      removeWorkout: (id) => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) })),
      addWorkout: (w) => {
        const id = uid();
        set((s) => ({ workouts: [...s.workouts, { ...w, id, volume: workoutVolume(w.exercises) }] }));
        return id;
      },

      addChat: (m) =>
        set((s) => ({ chat: [...s.chat, { ...m, id: uid(), at: Date.now() }].slice(-60) })),
      updateChatAction: (id, patch) =>
        set((s) => ({
          chat: s.chat.map((m) => (m.id === id && m.action ? { ...m, action: { ...m.action, ...patch } as ChatAction } : m)),
        })),
      clearChat: () => set({ chat: [] }),

      setFoodPrefs: (foodPrefs) => set({ foodPrefs }),
      hideIdea: (id) =>
        set((s) =>
          s.foodPrefs
            ? { foodPrefs: { ...s.foodPrefs, hidden: id ? [...new Set([...s.foodPrefs.hidden, id])] : [] } }
            : {},
        ),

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
function clearSources(all: Record<string, DaySources>, date: string, fields: DayField[]) {
  const cur = all[date];
  if (!cur || !fields.some((f) => cur[f])) return all;
  const next: DaySources = { ...cur };
  for (const f of fields) delete next[f];
  return { ...all, [date]: next };
}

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

/** Recompute a meal's totals from its items (after editing portions). */
export function totalsFromItems(items: FoodItem[]) {
  const sum = (k: "kcal" | "protein" | "carbs" | "fat" | "fiber") => Math.round(items.reduce((a, i) => a + (i[k] ?? 0), 0));
  return { kcal: sum("kcal"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat"), fiber: sum("fiber") };
}

/** Set an item's portion (0.5 = half of the original estimate). */
export function scaleItem(item: FoodItem, factor: number): FoodItem {
  const base = item.base ?? { qty: item.qty, kcal: item.kcal, protein: item.protein, carbs: item.carbs, fat: item.fat, fiber: item.fiber };
  const r = (n: number | undefined) => Math.round((n ?? 0) * factor);
  return {
    ...item,
    base,
    factor,
    kcal: r(base.kcal),
    protein: r(base.protein),
    carbs: r(base.carbs),
    fat: r(base.fat),
    fiber: r(base.fiber),
    qty: factor === 1 ? base.qty : `${base.qty ? `${base.qty} ` : ""}×${+factor.toFixed(2)}`,
  };
}
