// Backup and restore of everything logged on this device, plus a CSV of
// daily totals for spreadsheets. Files are made in the browser; nothing is uploaded.
import { Platform } from "react-native";

import { cleanHealth } from "./health-hub";
import { cleanPlan } from "./plan";
import { dayTotals, useStore } from "./store";

const KEYS = ["profile", "targets", "days", "daySources", "meals", "favorites", "routines", "weights", "workouts", "chat", "weeklyReview", "lastImport", "settings", "plan", "health", "foodPrefs"] as const;
const LISTS = ["meals", "favorites", "routines", "weights", "workouts", "chat"] as const;
const OBJECTS = ["profile", "targets", "days", "daySources", "settings", "plan", "health"] as const;
const APP = "fitness-hub";

export interface Backup {
  app: typeof APP;
  version: 1 | 2;
  exportedAt: string;
  data: Partial<Record<(typeof KEYS)[number], unknown>>;
}

export const backupSupported = Platform.OS === "web";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

export function makeBackup(s = useStore.getState()): Backup {
  const data: Backup["data"] = {};
  for (const k of KEYS) data[k] = s[k];
  return { app: APP, version: 2, exportedAt: new Date().toISOString(), data };
}

export function exportBackup() {
  const s = useStore.getState();
  const backup = makeBackup(s);
  download(`fitness-backup-${stamp()}.json`, JSON.stringify(backup), "application/json");
  return { meals: s.meals.length, workouts: s.workouts.length, days: Object.keys(s.days).length };
}

/** Check a backup file and say what's in it, without changing anything. */
export function readBackup(text: string) {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a backup from this app.");
  }
  const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  if (!object(raw) || raw.app !== APP || !object(raw.data)) throw new Error("That file isn't a backup from this app.");
  if (raw.version !== 1 && raw.version !== 2) throw new Error("This backup uses an unsupported version.");
  const data = raw.data;
  if (!KEYS.some((key) => key in data)
      || LISTS.some((key) => key in data && !Array.isArray(data[key]))
      || OBJECTS.some((key) => key in data && !object(data[key]))
      || ("foodPrefs" in data && data.foodPrefs !== null && !object(data.foodPrefs))) {
    throw new Error("This backup is missing data or contains invalid records.");
  }
  const b: Backup = { app: APP, version: raw.version, exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : "", data };
  const arr = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  return {
    backup: b,
    summary: {
      meals: arr(b.data.meals),
      workouts: arr(b.data.workouts),
      weights: arr(b.data.weights),
      days: b.data.days && typeof b.data.days === "object" ? Object.keys(b.data.days).length : 0,
      from: Number.isFinite(Date.parse(b.exportedAt)) ? b.exportedAt : undefined,
      includesPreferences: (["plan", "health", "foodPrefs"] as const).every((key) => key in data),
    },
  };
}

/** Replace this device's data with the backup's. The signed-in account stays. */
export function restoreBackup(b: Backup) {
  const patch: Record<string, unknown> = {};
  for (const k of KEYS) if (b.data[k] !== undefined) patch[k] = b.data[k];
  if ("plan" in patch) patch.plan = cleanPlan(patch.plan);
  if ("health" in patch) patch.health = cleanHealth(patch.health);
  useStore.setState({ ...patch, onboarded: true, activeWorkout: null });
}

/** One row per day: food, macros, steps, sleep, water, exercise, weight. */
export function exportCsv() {
  const s = useStore.getState();
  const dates = new Set<string>([...Object.keys(s.days), ...s.meals.map((m) => m.date), ...s.weights.map((w) => w.date), ...s.workouts.map((w) => w.date)]);
  const weight = new Map(s.weights.map((w) => [w.date, w.kg]));
  const rows = [["date", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "meals", "steps", "sleep_h", "water_ml", "active_min", "workouts", "volume_kg", "weight_kg"].join(",")];
  for (const d of [...dates].sort()) {
    const meals = s.meals.filter((m) => m.date === d);
    const t = dayTotals(meals);
    const day = s.days[d] ?? {};
    const w = s.workouts.filter((x) => x.date === d);
    rows.push(
      [d, ...(meals.length ? [t.kcal, t.protein, t.carbs, t.fat, t.fiber] : ["", "", "", "", ""]), meals.length, day.steps ?? "", day.sleepHours ?? "", day.waterMl ?? "", day.activeMinutes ?? "", w.length, w.reduce((a, x) => a + x.volume, 0), weight.get(d) ?? ""].join(","),
    );
  }
  download(`fitness-daily-${stamp()}.csv`, rows.join("\n"), "text/csv");
  return rows.length - 1;
}
