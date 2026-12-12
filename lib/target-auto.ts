// The smart calorie target, updating itself: once a week, if the user turned
// it on and there's enough data, maintenance moves towards what their logs
// measure, by at most 200 kcal at a time. Runs at startup (app/_layout).
import { adaptiveMaintenance, AUTO_EVERY_DAYS, autoStep } from "./adaptive";
import { fromKey, todayKey } from "./date";
import { useStore } from "./store";
import { hasNutritionTargets } from "./health";

export function maybeUpdateTarget(today = todayKey()): boolean {
  const s = useStore.getState();
  if (!s.settings.autoTarget || s.demo || !hasNutritionTargets(s.profile)) return false;
  const last = s.settings.autoTargetOn;
  if (last && (fromKey(today).getTime() - fromKey(last).getTime()) / 864e5 < AUTO_EVERY_DAYS) return false;
  const a = adaptiveMaintenance(s.meals, s.weights, s.profile);
  if (!a.ready) return false;
  s.setMeasuredTdee(autoStep(s.targets.measuredTdee, a.tdee));
  s.setSettings({ autoTargetOn: today });
  return true;
}
