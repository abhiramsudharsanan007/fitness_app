// The plain-words notes shown around a health import.
import { describe, expect, it } from "vitest";

import { addDays, dateKey, fromKey } from "@/lib/date";
import { dateRange, importCounts, importDone, importKeys, sleepNote, sourcesNote, staleNote } from "@/lib/importers/notes";

const today = fromKey("2026-12-04");
const key = (offset: number) => dateKey(addDays(today, offset));

describe("import notes", () => {
  const r = {
    days: { "2026-12-01": { steps: 8000, sleepHours: 7 }, "2026-12-02": { steps: 9000, waterMl: 2000 } },
    weights: [{ date: "2026-11-30", kg: 76.4 }],
  };

  it("lists every date and counts each kind of value", () => {
    expect(importKeys(r).sort()).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(importCounts(r)).toEqual({ steps: 2, sleep: 1, exercise: 0, water: 1, weights: 1 });
  });

  it("gives the date range oldest first", () => {
    expect(dateRange([])).toBe("");
    const text = dateRange(["2026-12-02", "2026-11-30"]);
    expect(text).toMatch(/30.*2026 to .*2.*2026/);
  });

  it("warns only when the newest day is more than two days old", () => {
    expect(staleNote([], today)).toBe("");
    expect(staleNote([key(-10), key(-2)], today)).toBe("");
    expect(staleNote([key(-10), key(-3)], today)).toMatch(/^The newest data in this export is from/);
  });

  it("explains a missing sleep file", () => {
    const none = sleepNote({ files: [], skipped: ["com.samsung.shealth.sleep_combined.2026.csv"] } as never);
    expect(none).toMatch(/^No sleep in this export/);
    expect(none).toContain("sleep_combined");
    const empty = sleepNote({ files: [{ name: "com.samsung.shealth.sleep.123.csv", kind: "sleep", columns: ["x.start_time", "x.end_time"] }], skipped: [] } as never);
    expect(empty).toBe("Found sleep but no nights in it. Its columns are: start_time, end_time.");
  });

  it("says what was saved", () => {
    expect(importDone("Apple Health", { days: 0, weights: 0, skipped: 4 }, [])).toContain("Use Apple’s");
    const done = importDone("Samsung Health", { days: 1, weights: 2, skipped: 3 }, [dateKey(new Date())]);
    expect(done).toBe("Imported 1 day and 2 weigh-ins from Samsung Health. Today, Trends and your rings now use them. 3 values were kept as you had them.");
  });

  it("names where today's numbers came from", () => {
    expect(sourcesNote({})).toBe("");
    expect(sourcesNote({ steps: "Samsung Health", sleepHours: "Samsung Health", waterMl: "Apple Health" })).toBe("Steps and sleep from Samsung Health. Water from Apple Health");
    expect(sourcesNote({ steps: "A", sleepHours: "A", activeMinutes: "A" })).toBe("Steps, sleep and exercise from A");
  });
});
