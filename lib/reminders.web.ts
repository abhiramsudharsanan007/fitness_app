// Reminders on the web: browser notifications while Zenith is open in a tab
// (a website can't wake itself up without a push server). The phone apps use
// reminders.ts; keep the two in step.
import { msUntil, PlannedReminder } from "./reminders-plan";

export const REMINDERS_NOTE = "In the browser, reminders show while Zenith is open in a tab. The phone app reminds you even when it's closed.";

let timers: ReturnType<typeof setTimeout>[] = [];

export async function canRemind(ask: boolean): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (!ask || Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

function arm(r: PlannedReminder) {
  const t = setTimeout(() => {
    try {
      new Notification(r.title, { body: r.body, tag: r.id });
    } catch {
      // Some mobile browsers only allow notifications from a service worker.
    }
    timers = timers.filter((x) => x !== t);
    arm(r);
  }, msUntil(new Date(), r.hour, r.minute));
  timers.push(t);
}

export async function applyReminders(plan: PlannedReminder[], ask = false): Promise<boolean> {
  timers.forEach(clearTimeout);
  timers = [];
  if (!plan.length) return true;
  if (!(await canRemind(ask))) return false;
  plan.forEach(arm);
  return true;
}
