// Keeps the device and the user's Supabase rows in step.
//
// The app stays local-first: every change is saved on the device straight
// away and works offline. This module then:
// - uploads what changed, shortly after each change (only the changed rows);
// - on sign-in, when the app comes back into view and when the connection
//   returns, downloads the account's rows and merges them in, so edits made
//   on another device show up here.
// The merge (lib/sync-rows.ts) keeps local changes that weren't uploaded yet,
// so nothing typed here is lost if two syncs overlap.
import { AppState } from "react-native";
import { create } from "zustand";

import { useStore } from "./store";
import { supabase, supabaseConfigured } from "./supabase";
import { changes, emptySnapshot, fromRows, KEY_COLUMN, merge, Row, Rows, Snapshot, snapshotOf, Synced, SYNCED_KEYS, TABLES, TableName, toRows } from "./sync-rows";

type Phase = "idle" | "syncing" | "offline" | "error";

export const useSync = create<{
  phase: Phase;
  lastSyncedAt: number | null;
  /** The first download after sign-in has finished (or given up). */
  ready: boolean;
  error: string | null;
}>(() => ({ phase: "idle", lastSyncedAt: null, ready: false, error: null }));

// The snapshot lives in the store, next to the data it describes.
const loadSnap = (): Snapshot => ({ ...emptySnapshot(), ...(useStore.getState().syncSnap ?? {}) });
const saveSnap = (userId: string, snap: Snapshot) => {
  if (useStore.getState().userId === userId) useStore.setState({ syncSnap: snap });
};

const synced = (): Synced => {
  const s = useStore.getState();
  return Object.fromEntries(SYNCED_KEYS.map((k) => [k, s[k]])) as unknown as Synced;
};

/** All of the user's rows. PostgREST returns at most 1000 rows per request, so read in pages. */
async function fetchAll(): Promise<Rows> {
  const rows = {} as Rows;
  await Promise.all(
    TABLES.map(async (t) => {
      const map = new Map<string, Row>();
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from(t).select("*").range(from, from + 999);
        if (error) throw error;
        for (const r of data as Row[]) {
          delete r.updated_at;
          map.set(String(r[KEY_COLUMN[t]]), r);
        }
        if (data.length < 1000) break;
      }
      rows[t] = map;
    }),
  );
  return rows;
}

/** Upload what differs from the snapshot; returns the snapshot after upload. */
async function upload(userId: string, local: Rows, snap: Snapshot): Promise<Snapshot> {
  const next: Snapshot = { ...snap };
  const todo = changes(local, snap);
  for (const t of TABLES) {
    const { upsert, remove } = todo[t];
    next[t] = { ...snap[t] };
    const keyCol = KEY_COLUMN[t];
    for (let i = 0; i < upsert.length; i += 500) {
      const batch = upsert.slice(i, i + 500);
      const { error } = await supabase.from(t).upsert(batch, { onConflict: t === "profiles" ? "id" : `user_id,${keyCol}` });
      if (error) throw error;
      const fresh = snapshotOf({ ...emptyRows(), [t]: new Map(batch.map((r) => [String(r[keyCol]), r])) });
      Object.assign(next[t], fresh[t]);
    }
    for (let i = 0; i < remove.length; i += 200) {
      const keys = remove.slice(i, i + 200);
      const { error } = await supabase.from(t).delete().in(keyCol, keys);
      if (error) throw error;
      for (const k of keys) delete next[t][k];
    }
  }
  saveSnap(userId, next);
  return next;
}

const emptyRows = (): Rows => ({ profiles: new Map(), meals: new Map(), day_logs: new Map(), weights: new Map(), workouts: new Map() });

/** Only the parts that really changed, so screens don't redraw for nothing. */
function patchFor(next: Partial<Synced>): Partial<Synced> {
  const cur = synced();
  const patch: Partial<Synced> = {};
  for (const k of Object.keys(next) as (keyof Synced)[]) {
    if (JSON.stringify(cur[k]) !== JSON.stringify(next[k])) (patch as Record<string, unknown>)[k] = next[k];
  }
  return patch;
}

// One sync at a time; a request made meanwhile runs once the current one ends.
let running: Promise<void> | null = null;
let again: "push" | "full" | null = null;

async function run(kind: "push" | "full") {
  const userId = useStore.getState().userId;
  if (!userId || !useStore.getState().token || !supabaseConfigured) return;
  useSync.setState({ phase: "syncing" });
  try {
    let snap = loadSnap();
    if (kind === "full") {
      const server = await fetchAll();
      const local = toRows(synced(), userId);
      const firstSync = TABLES.every((t) => Object.keys(snap[t]).length === 0);
      // A brand-new account has no profile row yet: this device's data is the
      // starting point, and is uploaded as it is.
      if (server.profiles.size > 0) {
        const canonical = toRows({ ...synced(), ...fromRows(server) } as Synced, userId);
        // Rows the server doesn't have (e.g. no profile fields) come from fromRows defaults; keep server keys only.
        for (const t of TABLES) for (const k of [...canonical[t].keys()]) if (!server[t].has(k)) canonical[t].delete(k);
        // First sync on this device: the account's profile wins over this
        // device's (usually blank) one, unless only this device finished setup.
        if (firstSync && !(useStore.getState().onboarded && !canonical.profiles.get(userId)?.onboarded)) local.profiles.clear();
        const merged = merge(canonical, local, snap);
        // merge() treats a missing local profile as deleted; the profile row is never deleted.
        if (!merged.profiles.size) merged.profiles = canonical.profiles;
        const patch = patchFor(fromRows(merged));
        if (Object.keys(patch).length) useStore.setState(patch);
        snap = snapshotOf(canonical);
      } else {
        snap = emptySnapshot();
      }
    }
    // The user may have switched accounts while we were downloading.
    if (useStore.getState().userId !== userId) return;
    await upload(userId, toRows(synced(), userId), snap);
    useSync.setState({ phase: "idle", lastSyncedAt: Date.now(), error: null });
  } catch (e) {
    const message = (e as { message?: string })?.message ?? String(e);
    const offline = /fetch|network|Failed to fetch|NetworkError/i.test(message);
    useSync.setState({ phase: offline ? "offline" : "error", error: offline ? null : message });
    if (!offline) console.warn("Sync failed:", message);
  } finally {
    if (kind === "full") useSync.setState({ ready: true });
  }
}

/** Sync now. "full" also downloads changes from other devices. */
export function syncNow(kind: "push" | "full" = "full"): Promise<void> {
  if (running) {
    again = again === "full" || kind === "full" ? "full" : "push";
    return running;
  }
  running = run(kind).finally(() => {
    running = null;
    const next = again;
    again = null;
    if (next) void syncNow(next);
  });
  return running;
}

let started = false;
let lastFull = 0;

/** Start watching for changes. Safe to call more than once. */
export function startSync() {
  if (started) return;
  started = true;

  // Upload shortly after the data changes (typing a number shouldn't send ten requests).
  let timer: ReturnType<typeof setTimeout> | null = null;
  useStore.subscribe((s, prev) => {
    if (!s.userId || !s.token) return;
    if (SYNCED_KEYS.some((k) => s[k] !== prev[k])) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void syncNow("push"), 1500);
    }
  });

  // Fetch other devices' changes when coming back to the app (at most twice a minute).
  const refresh = () => {
    if (Date.now() - lastFull < 30_000) return;
    lastFull = Date.now();
    void syncNow("full");
  };
  AppState.addEventListener("change", (state) => state === "active" && refresh());
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("online", () => void syncNow("full"));
    window.addEventListener("focus", refresh);
  }
}

/** First sync after signing in (or opening the app signed in). */
export function syncAfterSignIn() {
  lastFull = Date.now();
  useSync.setState({ ready: false });
  return syncNow("full");
}

/** Forget sync state when signing out. */
export function resetSync() {
  useSync.setState({ phase: "idle", lastSyncedAt: null, ready: false, error: null });
}

export type { TableName };
