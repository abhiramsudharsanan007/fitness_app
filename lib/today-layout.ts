// Which tiles Today shows and in what order. The user can reorder and hide
// them (Edit Today); until they do, tiles that only matter to some people
// (medicines, fasting, readiness before any check-in) appear once they're used.
export type TileKey = "plan" | "readiness" | "activity" | "steps" | "food" | "sleep" | "water" | "exercise" | "workouts" | "weight" | "mood" | "meds" | "fasting" | "cycle";
export type TileArea = "activity" | "sleep" | "food" | "body";

export const TILE_META: { key: TileKey; label: string; in: TileArea[]; wide?: boolean }[] = [
  { key: "activity", label: "Activity rings", in: ["activity"], wide: true },
  { key: "readiness", label: "Readiness", in: ["body", "sleep"], wide: true },
  { key: "plan", label: "Today's training", in: ["activity"], wide: true },
  { key: "steps", label: "Steps", in: ["activity"] },
  { key: "food", label: "Food", in: ["food"] },
  { key: "sleep", label: "Sleep", in: ["sleep"] },
  { key: "water", label: "Water", in: ["food"] },
  { key: "exercise", label: "Exercise minutes", in: ["activity"] },
  { key: "workouts", label: "Workouts", in: ["activity"] },
  { key: "weight", label: "Weight", in: ["body"] },
  { key: "mood", label: "Mood", in: ["body", "sleep"] },
  { key: "meds", label: "Medicines", in: ["body"] },
  { key: "fasting", label: "Fasting", in: ["food"] },
  { key: "cycle", label: "Cycle", in: ["body"] },
];

const KEYS = TILE_META.map((t) => t.key);

/** What a new user doesn't see until they use it. */
export function defaultHidden(used: { meds: boolean; fasting: boolean; checkedIn: boolean; cycle?: boolean; plan?: boolean }): TileKey[] {
  const out: TileKey[] = [];
  if (used.plan === false) out.push("plan");
  if (!used.cycle) out.push("cycle");
  if (!used.checkedIn) out.push("readiness");
  if (!used.meds) out.push("meds");
  if (!used.fasting) out.push("fasting");
  return out;
}

/**
 * Every tile once, in the user's order (unknown keys dropped, new tiles added
 * where they sit by default), each marked shown or hidden.
 */
export function arrangeTiles(saved: { order?: string[]; hidden?: string[] } | undefined, autoHidden: TileKey[]): { key: TileKey; shown: boolean }[] {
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
  const hidden = new Set<string>(saved?.hidden ?? autoHidden);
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
