// Reminders in the phone apps: local daily notifications scheduled on the
// device with expo-notifications (no server, nothing sent anywhere). The web
// version is reminders.web.ts; keep the two in step.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type { PlannedReminder } from "./reminders-plan";

export const REMINDERS_NOTE = "Reminders come from your phone, even when Zenith is closed.";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function canRemind(ask: boolean): Promise<boolean> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || !ask) return now.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Replace every scheduled reminder with this plan. */
export async function applyReminders(plan: PlannedReminder[], ask = false): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!plan.length) return true;
  if (!(await canRemind(ask))) return false;
  if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("reminders", { name: "Reminders", importance: Notifications.AndroidImportance.DEFAULT });
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: r.hour, minute: r.minute, channelId: "reminders" },
    });
  }
  return true;
}
