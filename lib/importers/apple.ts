// ─────────────────────────────────────────────
//  Apple Health import.
//  iPhone: Health app → profile picture → Export All Health Data gives
//  export.zip with apple_health_export/export.xml inside. That XML is often
//  hundreds of MB, so it's unzipped and parsed as a stream, chunk by chunk,
//  on the device. Nothing is uploaded.
//
//  The export lists every sample from every source (iPhone, Watch, apps), so
//  the same steps appear more than once. Per day we keep the source with the
//  highest total instead of adding sources together, which is close to what
//  the Health app itself shows.
// ─────────────────────────────────────────────
import type { DayLog, WeightEntry } from "../store";
import type { ImportResult, SamsungKind } from "./samsung";

type Kind = SamsungKind;

const TYPES: Record<string, Kind> = {
  HKQuantityTypeIdentifierStepCount: "steps",
  HKQuantityTypeIdentifierBodyMass: "weight",
  HKCategoryTypeIdentifierSleepAnalysis: "sleep",
  HKQuantityTypeIdentifierAppleExerciseTime: "exercise",
  HKQuantityTypeIdentifierDietaryWater: "water",
};

const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return m ? m[1] : "";
};

/** "2024-06-26 07:12:00 +0530" → local calendar date and epoch ms. */
const when = (s: string) => {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/.exec(s);
  if (!m) return null;
  return { day: m[1], ms: Date.parse(`${m[1]}T${m[2]}${m[3]}:${m[4]}`) };
};

export class AppleHealthParser {
  private rest = "";
  private perSource = { steps: new Map<string, Map<string, number>>(), exercise: new Map<string, Map<string, number>>(), water: new Map<string, Map<string, number>>() };
  private asleep = new Map<string, Map<string, number>>(); // day → source → ms
  private inBed = new Map<string, Map<string, number>>();
  private weight = new Map<string, { ms: number; kg: number }>();
  private rows: Partial<Record<Kind, number>> = {};

  private add(map: Map<string, Map<string, number>>, day: string, source: string, v: number) {
    let bySource = map.get(day);
    if (!bySource) map.set(day, (bySource = new Map()));
    bySource.set(source, (bySource.get(source) ?? 0) + v);
  }

  private record(tag: string) {
    const kind = TYPES[attr(tag, "type")];
    if (!kind) return;
    const source = attr(tag, "sourceName") || "?";
    const start = when(attr(tag, "startDate"));
    const end = when(attr(tag, "endDate"));
    if (!start || !end) return;
    const raw = attr(tag, "value");
    const unit = attr(tag, "unit");
    this.rows[kind] = (this.rows[kind] ?? 0) + 1;

    if (kind === "steps") {
      const v = Number(raw);
      if (v > 0) this.add(this.perSource.steps, start.day, source, v);
    } else if (kind === "exercise") {
      const v = Number(raw); // minutes
      if (v > 0) this.add(this.perSource.exercise, start.day, source, v);
    } else if (kind === "water") {
      let v = Number(raw);
      if (unit === "L") v *= 1000;
      else if (unit === "fl_oz_us") v *= 29.5735;
      if (v > 0) this.add(this.perSource.water, start.day, source, v);
    } else if (kind === "weight") {
      let kg = Number(raw);
      if (unit === "lb") kg *= 0.453592;
      else if (unit === "g") kg /= 1000;
      if (!(kg >= 25 && kg <= 350)) return;
      const prev = this.weight.get(start.day);
      if (!prev || start.ms >= prev.ms) this.weight.set(start.day, { ms: start.ms, kg });
    } else if (kind === "sleep") {
      const ms = end.ms - start.ms;
      if (!(ms > 0)) return;
      // Sleep counts for the morning you wake up.
      if (/Asleep/.test(raw)) this.add(this.asleep, end.day, source, ms);
      else if (/InBed/.test(raw)) this.add(this.inBed, end.day, source, ms);
    }
  }

  /** Feed the next piece of XML text. */
  push(text: string) {
    const s = this.rest + text;
    const re = /<Record\b[^>]*>/g;
    let m: RegExpExecArray | null;
    let last = 0;
    while ((m = re.exec(s))) {
      this.record(m[0]);
      last = re.lastIndex;
    }
    // Keep an unfinished tag for the next chunk.
    const open = s.lastIndexOf("<");
    this.rest = open >= last && s.indexOf(">", open) === -1 ? s.slice(open) : "";
  }

  finish(fileName: string): ImportResult {
    const days: Record<string, DayLog> = {};
    const put = (k: string, patch: DayLog) => (days[k] = { ...days[k], ...patch });
    const best = (bySource: Map<string, number>) => Math.max(...bySource.values());
    for (const [k, m] of this.perSource.steps) put(k, { steps: Math.round(best(m)) });
    for (const [k, m] of this.perSource.exercise) put(k, { activeMinutes: Math.min(600, Math.round(best(m))) });
    for (const [k, m] of this.perSource.water) put(k, { waterMl: Math.min(10_000, Math.round(best(m))) });
    for (const k of new Set([...this.asleep.keys(), ...this.inBed.keys()])) {
      const m = this.asleep.get(k) ?? this.inBed.get(k)!;
      put(k, { sleepHours: Math.min(16, Math.round((best(m) / 3_600_000) * 4) / 4) });
    }
    const weights: WeightEntry[] = [...this.weight.entries()]
      .map(([date, w]) => ({ date, kg: Math.round(w.kg * 10) / 10 }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const files = (Object.entries(this.rows) as [Kind, number][]).map(([kind, rows]) => ({ name: fileName, kind, rows }));
    return { days, weights, files, skipped: [] };
  }
}

/**
 * Read an Apple Health export (export.zip or export.xml) from a browser File,
 * reporting progress from 0 to 1.
 */
export async function parseAppleHealthFile(file: File, onProgress?: (p: number) => void): Promise<ImportResult> {
  const parser = new AppleHealthParser();
  const decoder = new TextDecoder();
  const isZip = /\.zip$/i.test(file.name) || file.type.includes("zip");
  const reader = file.stream().getReader();
  let read = 0;

  if (!isZip) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      read += value.length;
      parser.push(decoder.decode(value, { stream: true }));
      onProgress?.(read / file.size);
    }
    parser.push(decoder.decode());
    return parser.finish(file.name);
  }

  const { Unzip, UnzipInflate } = await import("fflate");
  let found = false;
  let failed: Error | null = null;
  const unzip = new Unzip((entry) => {
    // Only export.xml matters; skip the workout routes and ECG files.
    if (!/(^|\/)export\.xml$/i.test(entry.name)) return;
    found = true;
    entry.ondata = (err, chunk, final) => {
      if (err) failed = err;
      else {
        parser.push(decoder.decode(chunk, { stream: !final }));
      }
    };
    entry.start();
  });
  unzip.register(UnzipInflate);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      unzip.push(new Uint8Array(0), true);
      break;
    }
    read += value.length;
    unzip.push(value);
    onProgress?.(read / file.size);
    if (failed) throw failed;
    // Let the page breathe between chunks so the progress bar moves.
    await new Promise((r) => setTimeout(r, 0));
  }
  if (failed) throw failed;
  if (!found) throw new Error("That zip has no export.xml. Pick the export.zip from the Health app.");
  return parser.finish("export.xml");
}
