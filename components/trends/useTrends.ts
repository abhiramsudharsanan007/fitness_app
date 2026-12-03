// Everything the Trends screen shows, computed once per range.
import { useMemo } from "react";

import { Logs, periodKeys, RangeDays, summarize } from "@/lib/analytics";
import { useStore } from "@/lib/store";

export function useTrends(range: RangeDays) {
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const targets = useStore((s) => s.targets);

  const logs = useMemo<Logs>(() => ({ meals, days, workouts, weights, targets }), [meals, days, workouts, weights, targets]);
  const keys = useMemo(() => periodKeys(range), [range]);
  const now = useMemo(() => summarize(keys, logs), [keys, logs]);
  const before = useMemo(() => summarize(periodKeys(range, 1), logs), [range, logs]);
  const rangeWeights = useMemo(() => {
    const set = new Set(keys);
    return weights.filter((w) => set.has(w.date));
  }, [weights, keys]);
  const weightDelta = now.weightStart !== undefined && now.weightEnd !== undefined ? now.weightEnd - now.weightStart : null;

  return {
    range,
    keys,
    logs,
    now,
    before,
    targets,
    rangeWeights,
    weightDelta,
    /** "week", "month" or "three months" */
    period: range === 7 ? "week" : range === 30 ? "month" : "three months",
    /** Bars for 3 months are weeks, so the last bar is "this week". */
    latestLabel: range > 31 ? "This week" : "Today",
  };
}

export type Trends = ReturnType<typeof useTrends>;
