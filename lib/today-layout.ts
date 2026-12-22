// Which tiles Today shows and in what order. The user can reorder and hide
// them (Edit Today); until they do, tiles that only matter to some people
// (fasting, readiness before any check-in) appear once they're used, and the
// ones the top of Today already covers (food, water, sleep, medicines) stay off.
export type TileKey = "plan" | "readiness" | "activity" | "steps" | "food" | "sleep" | "water" | "exercise" | "weight" | "mood" | "meds" | "fasting" | "cycle";

/** `wide`: two columns on big screens. `pair`: shares a row with another small tile on phones. */
export const TILE_META: { key: TileKey; label: string; wide?: boolean; pair?: boolean }[] = [
  { key: "activity", label: "Activity rings", wide: true },
  { key: "readiness", label: "Readiness", wide: true },
  { key: "plan", label: "Today's training", wide: true },
  { key: "steps", label: "Steps", pair: true },
  { key: "food", label: "Food", pair: true },
  { key: "sleep", label: "Sleep", pair: true },
  { key: "water", label: "Water", pair: true },
  { key: "weight", label: "Weight", pair: true },
  { key: "exercise", label: "Exercise this week" },
  { key: "mood", label: "Mood" },
  { key: "meds", label: "Medicines" },
  { key: "fasting", label: "Fasting" },
  { key: "cycle", label: "Cycle" },
];

/** Shown by the calories card and the checklist, so off unless switched on. */
export const COVERED: TileKey[] = ["food", "sleep", "water", "meds"];

/** Saved in settings. Version 2 layouts were made with the checklist in place. */
export interface SavedTiles {
  order?: string[];
  hidden?: string[];
  v?: number;
}

const KEYS = TILE_META.map((t) => t.key);

/** What a new user doesn't see until they use it. */
export function defaultHidden(used: { /** The activity rings show, with the steps on them. */ rings?: boolean; fasting: boolean; checkedIn: boolean; cycle?: boolean; plan?: boolean }): TileKey[] {
  const out: TileKey[] = [...COVERED];
  if (used.rings) out.push("steps");
  if (used.plan === false) out.push("plan");
  if (!used.cycle) out.push("cycle");
  if (!used.checkedIn) out.push("readiness");
  if (!used.fasting) out.push("fasting");
  return out;
}

/**
 * Every tile once, in the user's order (unknown keys dropped, new tiles added
 * where they sit by default), each marked shown or hidden.
 */
export function arrangeTiles(saved: SavedTiles | undefined, autoHidden: TileKey[]): { key: TileKey; shown: boolean }[] {
  const order = (saved?.order ?? []).filter((k): k is TileKey => (KEYS as string[]).includes(k));
  const seen = new Set(order);
  const out: TileKey[] = [...order];
  // Insert tiles missing from a saved order after their default neighbour.
  KEYS.forEach((k, i) => {
    if (seen.has(k)) return;
    const prev = KEYS.slice(0, i).reverse().find((p) => out.includes(p));
    out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, k);
    seen.add(k);
  });
  // Layouts saved before the checklist existed get its tiles switched off once.
  const hidden = new Set<string>(saved?.hidden ? [...saved.hidden, ...(saved.v ? [] : COVERED)] : autoHidden);
  return out.map((key) => ({ key, shown: !hidden.has(key) }));
}

export function moveTile(keys: TileKey[], key: TileKey, by: -1 | 1): TileKey[] {
  const i = keys.indexOf(key);
  const j = i + by;
  if (i < 0 || j < 0 || j >= keys.length) return keys;
  const next = [...keys];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/**
 * Rows for a phone: small tiles next to each other in twos, in order; any
 * other tile, or a small one left without a partner, gets a row to itself.
 */
export function phoneRows(keys: TileKey[]): TileKey[][] {
  const pair = new Set(TILE_META.filter((t) => t.pair).map((t) => t.key));
  const rows: TileKey[][] = [];
  for (const k of keys) {
    const last = rows[rows.length - 1];
    if (pair.has(k) && last?.length === 1 && pair.has(last[0])) last.push(k);
    else rows.push([k]);
  }
  return rows;
}
