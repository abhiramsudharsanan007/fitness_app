// Health Connect on Android: the phone's shared health store, which Samsung
// Health, Google Fit, Fitbit and others write into. Only an app installed on
// the phone can read it, which is why this file exists only in the Android
// build; health-connect.ts stands in for it on the web and iOS.
import {
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
  type Permission,
  type RecordType,
} from "react-native-health-connect";

import { buildDays, dayRange, exerciseByDay, sleepByDay, weightsByDay, type Session } from "./health-connect-map";
import type { DayLog, WeightEntry } from "./store";

export const HEALTH_CONNECT_SUPPORTED = true;

export type Availability = "ready" | "update" | "missing";

/** What we read. Each is a separate switch in Health Connect's permission screen. */
const READS: RecordType[] = ["Steps", "SleepSession", "ExerciseSession", "Weight", "Hydration"];
const PERMISSIONS: Permission[] = READS.map((recordType) => ({ accessType: "read", recordType }));

let ready: Promise<boolean> | null = null;
const init = () => (ready ??= initialize().catch(() => false));

/** Is Health Connect on this phone? Android 14+ has it built in; older phones need the app. */
export async function availability(): Promise<Availability> {
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return "ready";
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return "update";
  } catch {}
  return "missing";
}

/** Which kinds of data the user has let us read, as record types. */
export async function grantedTypes(): Promise<string[]> {
  if (!(await init())) return [];
  try {
    const granted = await getGrantedPermissions();
    return granted.filter((p) => p.accessType === "read").map((p) => p.recordType);
  } catch {
    return [];
  }
}

/**
 * Show Health Connect's permission screen. Returns the data types allowed and
 * whether background reading was allowed too (newer Health Connect versions only).
 */
export async function connect(): Promise<{ types: string[]; background: boolean }> {
  if (!(await init())) throw new Error("Health Connect couldn't start on this phone.");
  const granted = await requestPermission(PERMISSIONS);
  const types = granted.filter((p) => p.accessType === "read").map((p) => p.recordType);
  let background = types.includes("BackgroundAccessPermission");
  if (types.length && !background) {
    // Asked separately: older Health Connect versions don't know this permission.
    try {
      const more = await requestPermission([{ accessType: "read", recordType: "BackgroundAccessPermission" }]);
      background = more.some((p) => p.recordType === "BackgroundAccessPermission");
    } catch {}
  }
  return { types: types.filter((t) => t !== "BackgroundAccessPermission"), background };
}

/** Health Connect's own settings, where people change or remove access. */
export function openSettings() {
  openHealthConnectSettings();
}

async function readAll<T extends RecordType>(type: T, startTime: string, endTime: string) {
  const out = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords(type, { timeRangeFilter: { operator: "between", startTime, endTime }, pageSize: 1000, pageToken });
    out.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return out;
}

/**
 * Read the given days (local "YYYY-MM-DD" keys, oldest first). Each kind of
 * data is read only if it's allowed; one that fails doesn't stop the others.
 */
export async function read(
  days: string[],
): Promise<{ days: Record<string, DayLog>; weights: WeightEntry[]; types: string[]; failed: string[] }> {
  if (!(await init()) || !days.length) return { days: {}, weights: [], types: [], failed: [] };
  const types = await grantedTypes();
  const can = (t: RecordType) => types.includes(t);
  // Kinds that couldn't be read, with the reason, so the card can say so.
  const failed = new Set<string>();
  const fail = (t: RecordType, e: unknown) => failed.add(`${t}: ${e instanceof Error ? e.message : String(e)}`);
  const from = dayRange(days[0]).startTime;
  const to = dayRange(days[days.length - 1]).endTime;
  // A night that ends on the first day started the evening before.
  const sleepFrom = new Date(new Date(from).getTime() - 18 * 3_600_000).toISOString();

  const steps: Record<string, number> = {};
  const waterMl: Record<string, number> = {};
  for (const day of days) {
    const range = { operator: "between" as const, ...dayRange(day) };
    if (can("Steps")) {
      try {
        steps[day] = (await aggregateRecord({ recordType: "Steps", timeRangeFilter: range })).COUNT_TOTAL ?? 0;
      } catch (e) {
        fail("Steps", e);
      }
    }
    if (can("Hydration")) {
      try {
        waterMl[day] = (await aggregateRecord({ recordType: "Hydration", timeRangeFilter: range })).VOLUME_TOTAL?.inMilliliters ?? 0;
      } catch (e) {
        fail("Hydration", e);
      }
    }
  }

  const inWindow = <T>(byDay: Record<string, T>) => Object.fromEntries(Object.entries(byDay).filter(([d]) => days.includes(d)));
  let sleep: ReturnType<typeof sleepByDay> = {};
  let exercise: Record<string, number> = {};
  let weights: WeightEntry[] = [];
  if (can("SleepSession")) {
    try {
      sleep = inWindow(sleepByDay((await readAll("SleepSession", sleepFrom, to)) as Session[]));
    } catch (e) {
      fail("SleepSession", e);
    }
  }
  if (can("ExerciseSession")) {
    try {
      exercise = inWindow(exerciseByDay((await readAll("ExerciseSession", from, to)) as Session[]));
    } catch (e) {
      fail("ExerciseSession", e);
    }
  }
  if (can("Weight")) {
    try {
      weights = weightsByDay(await readAll("Weight", from, to)).filter((w) => days.includes(w.date));
    } catch (e) {
      fail("Weight", e);
    }
  }

  return { days: buildDays({ steps, waterMl, sleep, exercise }), weights, types, failed: [...failed] };
}
