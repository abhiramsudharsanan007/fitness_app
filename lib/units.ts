// Body weight in kilograms or pounds. Everything is stored in kg; only entry
// and display convert. Lifting weights stay in kg for now.
import { formatNumber } from "./date";
import { useStore } from "./store";

export type WeightUnit = "kg" | "lb";
export const LB_PER_KG = 2.20462;

/** A stored kg value in the chosen unit. */
export const fromKg = (kg: number, unit: WeightUnit) => (unit === "lb" ? kg * LB_PER_KG : kg);
/** A value typed in the chosen unit, back to kg (rounded to 0.1 kg). */
export const toKg = (n: number, unit: WeightUnit) => Math.round((unit === "lb" ? n / LB_PER_KG : n) * 10) / 10;
/** "72.4 kg" or "159.6 lb". */
export const formatWeight = (kg: number, unit: WeightUnit, digits = 1) => `${formatNumber(fromKg(kg, unit), digits)} ${unit}`;
/** The range a body weight may take, in the chosen unit. */
export const weightRange = (unit: WeightUnit) => (unit === "lb" ? { min: 66, max: 660 } : { min: 30, max: 300 });

export function useWeightUnit() {
  const unit = useStore((s) => s.settings.weightUnit ?? "kg");
  return {
    unit,
    show: (kg: number) => fromKg(kg, unit),
    fmt: (kg: number, digits = 1) => formatWeight(kg, unit, digits),
    toKg: (n: number) => toKg(n, unit),
  };
}
