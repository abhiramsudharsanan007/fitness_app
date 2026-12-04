// Trend weight: a smoothed line through the weigh-ins, so a salty dinner or a
// glass of water doesn't look like progress lost. Each weigh-in moves the
// trend 10% of the way towards it per day since the last one (an
// exponentially weighted moving average that copes with gaps).
import { fromKey } from "./date";
import type { WeightEntry } from "./store";

/** How far each day's weigh-in pulls the trend. */
export const SMOOTHING = 0.1;

export interface TrendPoint {
  date: string;
  kg: number;
  trend: number;
}

export function weightTrend(weights: WeightEntry[]): TrendPoint[] {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const out: TrendPoint[] = [];
  for (const w of sorted) {
    const prev = out[out.length - 1];
    if (!prev) {
      out.push({ date: w.date, kg: w.kg, trend: w.kg });
      continue;
    }
    const days = Math.max(1, Math.round((fromKey(w.date).getTime() - fromKey(prev.date).getTime()) / 864e5));
    const pull = 1 - (1 - SMOOTHING) ** days;
    out.push({ date: w.date, kg: w.kg, trend: Math.round((prev.trend + (w.kg - prev.trend) * pull) * 100) / 100 });
  }
  return out;
}
