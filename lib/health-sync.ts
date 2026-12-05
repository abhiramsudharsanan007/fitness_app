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

/**
 * Read new data from Health Connect into the store. Safe to call often.
 * `full` reads the whole last 30 days again (the Update now button).
 */
export function syncHealthConnect(full = false): Promise<void> {
  if (!HEALTH_CONNECT_SUPPORTED) return Promise.resolve();
  return (running ??= (async () => {
    const s = useStore.getState();
    if (!s.healthConnect.on) return;
    try {
      const hc = s.healthConnect;
      const days = syncDays(hc.syncedAt, new Date(), hc.fullAt, full);
      const r = await read(days);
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
      const changed = Object.keys(r.days).filter((k) => JSON.stringify(after.days[k] ?? {}) !== dayBefore(k)).length;
      const weights = after.weights.filter((w) => !hadWeight.has(`${w.date}:${w.kg}`)).length;
      const found = Object.keys(r.days).length + r.weights.length;
      const firstRead = !s.healthConnect.syncedAt;
      const problem = r.failed.length ? ` Couldn't read ${r.failed.join("; ")}.` : "";
      s.setHealthConnect({
        syncedAt: Date.now(),
        // A month-long read that worked: the next ones can be short for a day.
        ...(days.length >= 30 && !r.failed.length && { fullAt: Date.now() }),
        types: r.types,
        error: r.failed.length > 0,
        note:
          (changed || weights
            ? `Updated ${[changed && plural(changed, "day"), weights && plural(weights, "weigh-in")].filter(Boolean).join(" and ")}.`
            : found
              ? "Up to date."
              : firstRead || !r.failed.length
                ? // Nothing at all in the last days: usually the other app isn't writing into Health Connect yet.
                  "Health Connect has nothing for these days yet. In Samsung Health, open Settings → Health Connect and allow it to write steps, sleep and the rest, then open Samsung Health once so it sends its data."
                : "") + problem,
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
    s.setHealthConnect({ on: true, types, background, syncedAt: null, fullAt: null, note: undefined, error: false });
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
