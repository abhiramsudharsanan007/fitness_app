// The checklist for one or more days, from the store (rules in lib/checklist.ts).
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { CheckItem, dayChecklist } from "@/lib/checklist";
import { todayKey } from "@/lib/date";
import { hasNutritionTargets } from "@/lib/health";
import { useStore } from "@/lib/store";

export function useChecklists(dates: string[]): CheckItem[][] {
  const today = todayKey();
  const data = useStore(
    useShallow((s) => ({ settings: s.settings.checklist, targets: s.targets, nutrition: hasNutritionTargets(s.profile), plan: s.plan, meds: s.health.meds, meals: s.meals, days: s.days, workouts: s.workouts })),
  );
  const key = dates.join();
  return useMemo(() => key.split(",").map((d) => dayChecklist(d, { ...data, today })), [key, data, today]);
}
