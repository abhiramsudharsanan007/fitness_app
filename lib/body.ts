// Tape measurements: what can be measured, the latest value and change of each,
// waist-to-height ratio and the US Navy body-fat estimate. Pure maths, tested
// in tests/body.test.ts.
import { addDays, dateKey, fromKey } from "./date";
import type { Sex } from "./health";
import type { DayExtra } from "./health-hub";
import type { DayLog } from "./store";

export type TapeKey = "waist" | "hip" | "chest" | "arm" | "thigh" | "neck" | "bodyFat";

export const TAPE: { key: TapeKey; label: string; unit: string; hint: string }[] = [
  { key: "waist", label: "Waist", unit: "cm", hint: "At the navel, relaxed" },
  { key: "hip", label: "Hips", unit: "cm", hint: "Widest point" },
  { key: "chest", label: "Chest", unit: "cm", hint: "Across the nipples" },
  { key: "arm", label: "Upper arm", unit: "cm", hint: "Flexed, widest point" },
  { key: "thigh", label: "Thigh", unit: "cm", hint: "Widest point" },
  { key: "neck", label: "Neck", unit: "cm", hint: "Below the Adam's apple" },
  { key: "bodyFat", label: "Body fat", unit: "%", hint: "From a smart scale or caliper" },
];

/** The newest value of one measurement and how it changed over ~30 days. */
export function tapeHistory(days: Record<string, DayLog>, key: TapeKey) {
  const points = Object.keys(days)
    .filter((k) => typeof (days[k] as DayExtra)[key] === "number")
    .sort()
    .map((date) => ({ date, value: (days[date] as DayExtra)[key]! }));
  if (!points.length) return null;
  const latest = points[points.length - 1];
  const ref = dateKey(addDays(fromKey(latest.date), -30));
  // The reading closest to 30 days before the latest one (but not the latest).
  const before = [...points.slice(0, -1)].reverse().find((p) => p.date <= ref) ?? (points.length > 1 ? points[0] : null);
  return { latest, before, change: before ? Math.round((latest.value - before.value) * 10) / 10 : null, points };
}

/** Waist ÷ height; under 0.5 is the usual healthy cut-off. */
export function waistToHeight(waistCm?: number, heightCm?: number) {
  if (!waistCm || !heightCm) return null;
  const r = Math.round((waistCm / heightCm) * 100) / 100;
  return { ratio: r, label: r < 0.4 ? "Low" : r < 0.5 ? "Healthy range" : r < 0.6 ? "Above the healthy range" : "Well above the healthy range", good: r >= 0.4 && r < 0.5 };
}

/** US Navy body-fat estimate from tape measurements (±3–4%). */
export function navyBodyFat(sex: Sex, heightCm: number, waistCm?: number, neckCm?: number, hipCm?: number) {
  if (!heightCm || !waistCm || !neckCm) return null;
  let bf: number;
  if (sex === "female") {
    if (!hipCm || waistCm + hipCm - neckCm <= 0) return null;
    bf = 495 / (1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.221 * Math.log10(heightCm)) - 450;
  } else {
    if (waistCm - neckCm <= 0) return null;
    bf = 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450;
  }
  return bf > 2 && bf < 70 ? Math.round(bf * 10) / 10 : null;
}
