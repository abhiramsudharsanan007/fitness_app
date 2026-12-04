// Bringing Health Connect's readings into the app: on connect, whenever the
// app comes back to the front, and in the background (health-background).
// Values go through importData like an export import, so numbers the user
// typed in themselves are never replaced; Health Connect's own earlier values
// are refreshed. Once saved, lib/sync uploads them, so the website shows them too.
import { AppState } from "react-native";

import { HEALTH_CONNECT, syncDays } from "./health-connect-map";
import { availability, connect, HEALTH_CONNECT_SUPPORTED, read } from "./health-connect";
import { useStore } from "./store";

/** Don't read again within this long when the app comes to the front. */
const RESUME_GAP_MS = 5 * 60_000;

let running: Promise<void> | null = null;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Read new data from Health Connect into the store. Safe to call often. */
export function syncHealthConnect(): Promise<void> {
  if (!HEALTH_CONNECT_SUPPORTED) return Promise.resolve();
  return (running ??= (async () => {
    const s = useStore.getState();
    if (!s.healthConnect.on) return;
    try {
      const r = await read(syncDays(s.healthConnect.syncedAt));
      if (!r.types.length) {
        s.setHealthConnect({ types: [], note: "Zenith isn't allowed to read anything yet. Open Health Connect to allow steps, sleep and more.", error: true });
        return;
      }
      // Count what really changed: a refresh often brings the same numbers again.
      const before = useStore.getState();
      const dayBefore = (k: string) => JSON.stringify(before.days[k] ?? {});
      const hadWeight = new Set(before.weights.map((w) => `${w.date}:${w.kg}`));
      s.importData({ days: r.days, weights: r.weights }, false, HEALTH_CONNECT);
      const after = useStore.getState();
      const days = Object.keys(r.days).filter((k) => JSON.stringify(after.days[k] ?? {}) !== dayBefore(k)).length;
      const weights = after.weights.filter((w) => !hadWeight.has(`${w.date}:${w.kg}`)).length;
      s.setHealthConnect({
        syncedAt: Date.now(),
        types: r.types,
        error: false,
        note:
          days || weights
            ? `Updated ${[days && plural(days, "day"), weights && plural(weights, "weigh-in")].filter(Boolean).join(" and ")}.`
            : "Up to date.",
      });
    } catch (e) {
      s.setHealthConnect({ note: e instanceof Error ? e.message : "Couldn't read Health Connect.", error: true });
    }
  })().finally(() => {
    running = null;
  }));
}

/** The Connect button: check Health Connect is there, ask for access, then read. */
export async function connectHealthConnect(): Promise<string | null> {
  const s = useStore.getState();
  const has = await availability();
  if (has === "missing") return "Health Connect isn't on this phone. It's built into Android 14 and newer; on older phones, install Health Connect from the Play Store first.";
  if (has === "update") return "Health Connect needs an update. Update it from the Play Store, then try again.";
  try {
    const { types, background } = await connect();
    if (!types.length) return "Nothing was allowed. Tap Connect again and switch on the data you want Zenith to read.";
    s.setHealthConnect({ on: true, types, background, syncedAt: null, note: undefined, error: false });
    await syncHealthConnect();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Couldn't connect to Health Connect.";
  }
}

/** Stop reading. Access stays granted in Health Connect until the user removes it there. */
export function disconnectHealthConnect() {
  useStore.getState().setHealthConnect({ on: false, note: undefined, error: false });
}

let watching = false;

/** Read again whenever the app comes back to the front (call once at startup). */
export function watchHealthConnect() {
  if (!HEALTH_CONNECT_SUPPORTED || watching) return;
  watching = true;
  const maybe = () => {
    const hc = useStore.getState().healthConnect;
    if (hc.on && Date.now() - (hc.syncedAt ?? 0) > RESUME_GAP_MS) void syncHealthConnect();
  };
  AppState.addEventListener("change", (state) => state === "active" && maybe());
  // The store loads from storage asynchronously; read once it has.
  if (useStore.persist.hasHydrated()) maybe();
  else useStore.persist.onFinishHydration(maybe);
}
