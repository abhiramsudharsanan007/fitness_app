// The health hub's data: readings typed in by hand (blood pressure, resting
// heart rate, glucose, SpO2), medicines and supplements, how the body feels
// (soreness, stress), caffeine and alcohol, a Medical ID and fasting.
// Daily values sit on each day's log; the rest on the profile. The cleaners
// here are used by sync (lib/sync-rows.ts) so only believable values travel.
import { cleanPhysique, Physique } from "./physique";

export type GlucoseWhen = "fasting" | "after-meal" | "random";

/** Daily readings beyond steps, water, sleep and mood. All optional. */
export interface DayExtra {
  /** Blood pressure, mmHg. */
  bpSys?: number;
  bpDia?: number;
  /** Resting heart rate, beats per minute. */
  restingHr?: number;
  /** Blood glucose, mg/dL, and when it was taken. */
  glucose?: number;
  glucoseWhen?: GlucoseWhen;
  /** Blood oxygen, %. */
  spo2?: number;
  /** Ids of medicines taken that day. */
  meds?: string[];
  /** Ids of the user's own habits ticked that day (lib/checklist.ts). */
  habits?: string[];
  /** Muscle soreness and stress, 1 (none) to 5 (a lot). */
  soreness?: number;
  stress?: number;
  /** Cups of coffee or tea, and alcoholic drinks. */
  caffeine?: number;
  alcohol?: number;
  /** A short note about the day ("ran in the rain", "headache"). */
  note?: string;
  /** Tape measurements, cm, and body fat, %. */
  waist?: number;
  hip?: number;
  chest?: number;
  arm?: number;
  thigh?: number;
  neck?: number;
  bodyFat?: number;
  /** A period day and its flow: 1 light, 2 medium, 3 heavy (lib/cycle.ts). */
  period?: number;
}

export const EXTRA_KEYS = ["bpSys", "bpDia", "restingHr", "glucose", "glucoseWhen", "spo2", "meds", "habits", "soreness", "stress", "caffeine", "alcohol", "note", "waist", "hip", "chest", "arm", "thigh", "neck", "bodyFat", "period"] as const;

export interface Medication {
  id: string;
  name: string;
  /** "500 mg", "1 tablet". */
  dose?: string;
  /** When it's taken, e.g. "Morning", "After dinner". */
  when?: string;
}

export interface MedicalId {
  bloodGroup?: string;
  allergies?: string;
  conditions?: string;
  medicines?: string;
  contactName?: string;
  contactPhone?: string;
  notes?: string;
}

export interface Fasting {
  /** When the current fast started (epoch ms), or null when eating. */
  start: number | null;
  goalHours: number;
  /** Finished fasts, newest last (kept to the last 60). */
  history: { start: number; end: number }[];
}

export interface HealthProfile {
  meds: Medication[];
  medical: MedicalId;
  fasting: Fasting;
  /** The body goal (lib/physique.ts), when one was chosen. */
  physique?: Physique;
}

export const EMPTY_HEALTH: HealthProfile = { meds: [], medical: {}, fasting: { start: null, goalHours: 16, history: [] } };

export const BLOOD_GROUPS = ["A+", "A−", "B+", "B−", "AB+", "AB−", "O+", "O−"];

const num = (v: unknown, min: number, max: number, round = 0): number | undefined => {
  const n = Number(v);
  if (v === null || v === undefined || v === "" || !Number.isFinite(n) || n < min || n > max) return undefined;
  const f = 10 ** round;
  return Math.round(n * f) / f;
};
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);

/** Ticked ids; undefined when there are none. */
const ids = (v: unknown): string[] | undefined => {
  const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 40).map((x) => x.slice(0, 40)) : [];
  return list.length ? list : undefined;
};

/** Only believable daily readings; anything else is dropped. */
export function cleanExtra(d: Record<string, unknown>): DayExtra {
  const out: DayExtra = {
    bpSys: num(d.bpSys, 60, 260),
    bpDia: num(d.bpDia, 30, 160),
    restingHr: num(d.restingHr, 25, 220),
    glucose: num(d.glucose, 20, 600),
    glucoseWhen: d.glucoseWhen === "fasting" || d.glucoseWhen === "after-meal" || d.glucoseWhen === "random" ? d.glucoseWhen : undefined,
    spo2: num(d.spo2, 50, 100),
    meds: ids(d.meds),
    habits: ids(d.habits),
    soreness: num(d.soreness, 1, 5),
    stress: num(d.stress, 1, 5),
    caffeine: num(d.caffeine, 0, 30),
    alcohol: num(d.alcohol, 0, 40),
    note: text(d.note, 500),
    waist: num(d.waist, 30, 250, 1),
    hip: num(d.hip, 30, 250, 1),
    chest: num(d.chest, 30, 250, 1),
    arm: num(d.arm, 10, 80, 1),
    thigh: num(d.thigh, 20, 120, 1),
    neck: num(d.neck, 15, 80, 1),
    bodyFat: num(d.bodyFat, 3, 70, 1),
    period: num(d.period, 1, 3),
  };
  if (out.glucose === undefined) delete out.glucoseWhen;
  for (const k of EXTRA_KEYS) if (out[k] === undefined) delete out[k];
  return out;
}

/** The profile's health data, with sensible defaults and limits. */
export function cleanHealth(v: unknown): HealthProfile {
  const h = (v && typeof v === "object" ? v : {}) as Partial<HealthProfile>;
  const meds = Array.isArray(h.meds)
    ? h.meds
        .filter((m) => m && typeof m.id === "string" && typeof m.name === "string" && m.name.trim())
        .slice(0, 40)
        .map((m) => ({ id: m.id.slice(0, 40), name: m.name.trim().slice(0, 80), dose: text(m.dose, 40), when: text(m.when, 40) }))
    : [];
  const med = (h.medical ?? {}) as MedicalId;
  const medical: MedicalId = {};
  for (const k of ["bloodGroup", "allergies", "conditions", "medicines", "contactName", "contactPhone", "notes"] as const) {
    const t = text(med[k], k === "notes" ? 600 : 200);
    if (t) medical[k] = t;
  }
  const f = (h.fasting ?? {}) as Partial<Fasting>;
  const fasting: Fasting = {
    start: typeof f.start === "number" && f.start > 0 ? f.start : null,
    goalHours: num(f.goalHours, 8, 72) ?? 16,
    history: Array.isArray(f.history) ? f.history.filter((x) => x && x.end > x.start).slice(-60) : [],
  };
  const physique = cleanPhysique(h.physique);
  return physique ? { meds, medical, fasting, physique } : { meds, medical, fasting };
}

/** Blood pressure category (ACC/AHA 2017), for a gentle label, not a diagnosis. */
export function bpCategory(sys: number, dia: number): { label: string; tone: "good" | "watch" | "high" } {
  if (sys >= 140 || dia >= 90) return { label: "High (stage 2 range)", tone: "high" };
  if (sys >= 130 || dia >= 80) return { label: "High (stage 1 range)", tone: "watch" };
  if (sys >= 120) return { label: "Elevated", tone: "watch" };
  return { label: "Normal", tone: "good" };
}

/** Glucose label by when it was taken (ADA ranges), not a diagnosis. */
export function glucoseCategory(mgdl: number, when: GlucoseWhen = "random"): { label: string; tone: "good" | "watch" | "high" } {
  if (mgdl < 70) return { label: "Low", tone: "high" };
  if (when === "fasting") return mgdl >= 126 ? { label: "High for fasting", tone: "high" } : mgdl >= 100 ? { label: "Above normal fasting", tone: "watch" } : { label: "Normal fasting", tone: "good" };
  return mgdl >= 200 ? { label: "High", tone: "high" } : mgdl >= 140 ? { label: "Above normal", tone: "watch" } : { label: "Normal", tone: "good" };
}
