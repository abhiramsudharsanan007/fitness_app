// Which daily notifications to schedule for the user's reminder settings.
// Pure, tested in tests/reminders.test.ts; lib/reminders(.web).ts schedule them.
import type { Medication } from "./health-hub";
import type { Reminders } from "./store";

export interface PlannedReminder {
  id: string;
  title: string;
  body: string;
  hour: number;
  minute: number;
}

export const WATER_HOURS = [10, 12, 14, 16, 18, 20];

const at = (t?: string) => {
  const m = t && /^(\d{2}):(\d{2})$/.exec(t);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
};

export function reminderPlan(r: Reminders | undefined, meds: Medication[]): PlannedReminder[] {
  if (!r) return [];
  const out: PlannedReminder[] = [];
  const checkin = at(r.checkin);
  if (checkin) out.push({ id: "checkin", title: "Morning check-in", body: "How did you sleep? Ten seconds to log sleep, mood and weight.", ...checkin });
  const med = at(r.meds);
  if (med && meds.length) {
    const names = meds.map((m) => m.name);
    const list = names.length <= 3 ? names.join(", ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
    out.push({ id: "meds", title: "Medicines", body: `Time for ${list}. Tick them off in Zenith.`, ...med });
  }
  const bed = at(r.bedtime);
  if (bed) out.push({ id: "bedtime", title: "Wind down", body: "Bedtime soon. Screens off and lights low help you fall asleep faster.", ...bed });
  if (r.water) for (const h of WATER_HOURS) out.push({ id: `water-${h}`, title: "Water", body: "A glass of water now keeps you on track.", hour: h, minute: 0 });
  return out;
}

/** Milliseconds from `now` until the next hour:minute. */
export function msUntil(now: Date, hour: number, minute: number) {
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}
