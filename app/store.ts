import { create } from "zustand";

import { getApiBaseUrl } from "../constants/api";

// ─────────────────────────────────────────────
//  PREMIUM FITNESS STORE — v4 (original)
// ─────────────────────────────────────────────

const emptyProfile = {
  name: "",
  weight: 0,
  height: 0,
  age: 0,
  goalWeight: 0,
  goalDeadlineDays: 90,
  activityLevel: 1.55,
};

export interface DailyLog {
  date: string;
  volume: number;
  calories: number;
  protein: number;
  steps: number;
  sets: number;
  duration: number;
}

export interface UserProfile {
  name: string;
  weight: number;
  height: number;
  age: number;
  goalWeight: number;
  goalDeadlineDays: number;
  activityLevel: number;
}

export interface AITargets {
  kcal: number;
  protein: number;
  steps: number;
  deficit: number;
  reasoning: string;
  generatedAt: string;
}

interface AppState {
  token: string | null;
  setToken: (token: string | null) => void;
  logout: () => void;
  initSync: () => Promise<void>;

  profile: UserProfile;
  setProfile: (p: Partial<UserProfile>) => void;

  aiTargets: AITargets | null;
  setAITargets: (t: AITargets) => void;

  totalVolume: number;
  setTotalVolume: (v: number) => void;

  protein: number;
  calories: number;
  steps: number;
  setProtein: (p: number) => void;
  setCalories: (c: number) => void;
  setSteps: (s: number) => void;

  dailyLog: DailyLog[];
  logToday: (data: Partial<DailyLog>) => void;
  getLogForDate: (date: string) => DailyLog | undefined;
}

const todayStr = () => new Date().toISOString().split("T")[0];

export const useStore = create<AppState>((set, get) => ({
  token: null,
  setToken: (token) => set({ token }),

  logout: () =>
    set({
      token: null,
      dailyLog: [],
      profile: { ...emptyProfile },
      aiTargets: null,
      totalVolume: 0,
      protein: 0,
      calories: 0,
      steps: 0,
    }),

  initSync: async () => {
    const token = get().token;
    if (!token) return;
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/user/sync`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        set((s) => ({
          profile: { ...s.profile, ...data.profile },
          dailyLog: Array.isArray(data.dailyLog) ? data.dailyLog : [],
        }));
      }
    } catch (e) {
      console.error("Sync failed", e);
    }
  },

  profile: { ...emptyProfile },
  setProfile: (p) =>
    set((s) => {
      const pNew = { ...s.profile, ...p };
      if (s.token) {
        fetch(`${getApiBaseUrl()}/api/user/update`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${s.token}`,
          },
          body: JSON.stringify({ profile: pNew }),
        }).catch(() => {});
      }
      return { profile: pNew };
    }),

  aiTargets: null,
  setAITargets: (t) => set({ aiTargets: t }),

  totalVolume: 0,
  setTotalVolume: (v) => set({ totalVolume: v }),

  protein: 0,
  calories: 0,
  steps: 0,
  setProtein: (p) => set({ protein: p }),
  setCalories: (c) => set({ calories: c }),
  setSteps: (s) => set({ steps: s }),

  dailyLog: [],

  logToday: (data) =>
    set((s) => {
      const today = todayStr();
      const exists = s.dailyLog.find((l) => l.date === today);
      const blank: DailyLog = {
        date: today,
        volume: 0,
        calories: 0,
        protein: 0,
        steps: 0,
        sets: 0,
        duration: 0,
      };
      if (exists) {
        return {
          dailyLog: s.dailyLog.map((l) =>
            l.date === today ? { ...l, ...data } : l,
          ),
          ...(data.calories !== undefined ? { calories: data.calories } : {}),
          ...(data.protein !== undefined ? { protein: data.protein } : {}),
          ...(data.steps !== undefined ? { steps: data.steps } : {}),
        };
      }
      return {
        dailyLog: [...s.dailyLog.slice(-59), { ...blank, ...data }],
      };
    }),

  getLogForDate: (date) => get().dailyLog.find((l) => l.date === date),
}));
