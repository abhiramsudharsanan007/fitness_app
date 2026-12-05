// Health Connect exists only on Android phones, so the web and iOS builds get
// this stand-in. The real reader is health-connect.android.ts; keep the two in step.
import type { DayLog, WeightEntry } from "./store";

export const HEALTH_CONNECT_SUPPORTED = false;

export type Availability = "ready" | "update" | "missing";

export async function availability(): Promise<Availability> {
  return "missing";
}

export async function grantedTypes(): Promise<string[]> {
  return [];
}

export async function connect(): Promise<{ types: string[]; background: boolean }> {
  throw new Error("Health Connect works in the Android app.");
}

export function openSettings() {}

export async function read(
  _days: string[],
): Promise<{ days: Record<string, DayLog>; weights: WeightEntry[]; types: string[]; failed: string[] }> {
  return { days: {}, weights: [], types: [], failed: [] };
}
