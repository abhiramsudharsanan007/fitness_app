export type RoutineAction = "workout" | "checkin" | "food";

export interface RoutineRule {
  id: string;
  name: string;
  days: number[];
  time: string;
  action: RoutineAction;
  workoutId?: string;
  enabled: boolean;
}

export function dueRules(rules: RoutineRule[], now: Date) {
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return rules.filter((rule) => rule.enabled && rule.days.includes(now.getDay()) && rule.time <= time);
}
import { addDays, dateKey } from "./date";


export function nextRoutineRun(rule: RoutineRule, now: Date, handled?: string, snoozed?: number) {
  if (!rule.enabled || !rule.days.length) return null;
  const [hours, minutes] = rule.time.split(":").map(Number);
  for (let offset = 0; offset <= 7; offset++) {
    const next = addDays(now, offset);
    if (!rule.days.includes(next.getDay()) || handled === dateKey(next)) continue;
    next.setHours(hours, minutes, 0, 0);
    if (offset === 0 && snoozed && dateKey(new Date(snoozed)) !== dateKey(now)) continue;
    if (offset === 0 && snoozed) {
      next.setTime(Math.max(+next, snoozed));
    }
    return next;
  }
  return null;
}
