// Reading Health Connect while the app is closed. Android runs this every
// half hour or so (it decides exactly when, to save battery), and only when
// the user allowed background reading in Health Connect. The new readings
// are then uploaded, so the website is up to date without opening the phone app.
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

import { syncHealthConnect } from "./health-sync";
import { useStore } from "./store";
import { syncNow } from "./sync";

const TASK = "zenith-health-connect";

// Must run when the module loads (it's imported from app/_layout), so Android
// can find the task when it starts the app's code in the background.
TaskManager.defineTask(TASK, async () => {
  try {
    if (!useStore.persist.hasHydrated()) await useStore.persist.rehydrate();
    const s = useStore.getState();
    if (!s.healthConnect.on) return BackgroundTask.BackgroundTaskResult.Success;
    await syncHealthConnect();
    const after = useStore.getState();
    if (after.userId && after.token && !after.demo) await syncNow("push").catch(() => {});
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Turn the background read on or off to match the user's choice. */
export async function setHealthBackground(on: boolean) {
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(TASK);
    if (on && !registered) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 30 });
    if (!on && registered) await BackgroundTask.unregisterTaskAsync(TASK);
  } catch {}
}
