// Plain-words notes about a health import, shown before and after importing.
import { addDays, dateKey, fromKey } from "../date";
import type { ImportResult } from "./samsung";

const longDay = (k: string) => fromKey(k).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** All the dates an import covers. */
export const importKeys = (r: Pick<ImportResult, "days" | "weights">) => [...Object.keys(r.days), ...r.weights.map((w) => w.date)];

/** "3 Nov 2026 to 2 Dec 2026" */
export function dateRange(keys: string[]) {
  if (!keys.length) return "";
  const s = [...keys].sort();
  return `${longDay(s[0])} to ${longDay(s[s.length - 1])}`;
}

/** A warning when the newest day is too old to show on Today. */
export function staleNote(keys: string[], today = new Date()) {
  if (!keys.length) return "";
  const newest = [...keys].sort().pop()!;
  if (newest >= dateKey(addDays(today, -2))) return "";
  const day = fromKey(newest).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  return `The newest data in this export is from ${day}, so Today and this week's rings won't show it. Export again to bring in recent days, or see older days in Trends (3 months) and in the table here.`;
}

/** How many days hold each kind of value. */
export function importCounts(r: Pick<ImportResult, "days" | "weights">) {
  const d = Object.values(r.days);
  return {
    steps: d.filter((x) => x.steps).length,
    sleep: d.filter((x) => x.sleepHours).length,
    exercise: d.filter((x) => x.activeMinutes).length,
    water: d.filter((x) => x.waterMl).length,
    weights: r.weights.length,
  };
}

/** Why a Samsung export brought in no sleep. */
export function sleepNote(r: Pick<ImportResult, "files" | "skipped">) {
  const sleepFile = r.files.find((f) => f.kind === "sleep");
  const others = r.skipped.filter((n) => /sleep/i.test(n));
  const short = (name: string) => name.replace(/^com\.samsung\.(s)?health\./, "").replace(/\.\d+\.csv$/, "");
  if (sleepFile) {
    const cols = sleepFile.columns?.length ? `. Its columns are: ${sleepFile.columns.map((c) => c.split(".").pop()).slice(0, 12).join(", ")}` : "";
    return `Found ${short(sleepFile.name)} but no nights in it${cols}.`;
  }
  const extra = others.length ? `. Other sleep files found: ${others.map(short).join(", ")}` : "";
  return `No sleep in this export. Samsung Health saves sleep only when a Galaxy Watch or Ring tracks it, or when you add it by hand in the app${extra}.`;
}

/** What to tell the user once an import is saved. */
export function importDone(source: string, r: { days: number; weights: number; skipped: number }, keys: string[]) {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (!r.days && !r.weights) {
    const theirs = source === "Apple Health" ? "Apple’s" : "Samsung’s";
    return `Nothing changed: every day in the export already had your own numbers. Import again and choose “Use ${theirs}” to replace them.`;
  }
  const stale = staleNote(keys);
  return [
    `Imported ${plural(r.days, "day", "days")} and ${plural(r.weights, "weigh-in", "weigh-ins")} from ${source}.`,
    stale ? "" : "Today, Trends and your rings now use them.",
    r.skipped ? `${r.skipped} values were kept as you had them.` : "",
    stale,
  ]
    .filter(Boolean)
    .join(" ");
}

const FIELD_NAMES: Record<string, string> = { steps: "steps", sleepHours: "sleep", activeMinutes: "exercise", waterMl: "water" };

/** "Steps and sleep from Samsung Health" for a day whose numbers were imported. */
export function sourcesNote(sources: Partial<Record<string, string>>) {
  const byApp = new Map<string, string[]>();
  for (const [field, app] of Object.entries(sources)) if (app) byApp.set(app, [...(byApp.get(app) ?? []), FIELD_NAMES[field] ?? field]);
  return [...byApp.entries()]
    .map(([app, fields]) => `${fields.join(", ").replace(/, ([^,]*)$/, " and $1")} from ${app}`)
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
    .join(". ");
}
