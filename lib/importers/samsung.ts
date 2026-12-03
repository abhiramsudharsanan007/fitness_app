// ─────────────────────────────────────────────
//  Samsung Health import.
//  Samsung Health has no web API; its Data SDK is Android-only and needs
//  partner approval. What every user CAN do for free is
//  Samsung Health → Settings → Download personal data, which writes one CSV
//  per data type. This reads those files on the device (nothing is uploaded).
//
//  The CSVs start with a metadata line, then a header. Column names are often
//  prefixed (com.samsung.health.weight.weight), so columns are matched by
//  their last segment. Times are UTC plus a separate "UTC+0530" offset column.
// ─────────────────────────────────────────────
import type { DayLog, WeightEntry } from "../store";

export type SamsungKind = "steps" | "sleep" | "weight" | "exercise" | "water";

export interface ImportResult {
  days: Record<string, DayLog>;
  weights: WeightEntry[];
  /** Files we recognised, by kind, with how many rows each gave. */
  files: {
    name: string;
    kind: SamsungKind;
    rows: number;
    columns?: string[];
  }[];
  skipped: string[];
}

/** Which export file is this? Based on Samsung's file names. */
export function detectKind(fileName: string): SamsungKind | null {
  const n = (fileName.split(/[\\/]/).pop() ?? fileName).toLowerCase();
  if (!n.endsWith(".csv")) return null;
  // Daily step totals: step_daily_trend on most phones, pedometer_day_summary on some.
  // pedometer_step_count holds the individual walking sessions; we total those
  // per day only for days the daily files don't cover.
  if (
    n.includes("step_daily_trend") ||
    n.includes("pedometer_day_summary") ||
    n.includes("pedometer_step_count")
  )
    return "steps";
  // Sleep sessions: com.samsung.shealth.sleep.<date>.csv on most versions,
  // sleep_combined on some newer ones. Stage, snoring and goal files are skipped.
  if (
    /com\.samsung\.(s)?health\.sleep\.\d/.test(n) ||
    /\.sleep\.\d+\.csv$/.test(n) ||
    n.includes("sleep_combined")
  )
    return "sleep";
  if (/\.weight\.\d+\.csv$/.test(n)) return "weight";
  if (/\.exercise\.\d+\.csv$/.test(n)) return "exercise";
  if (n.includes("water_intake")) return "water";
  return null;
}

/** Minimal CSV line parser that handles quoted fields. */
function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

function table(text: string) {
  const lines = text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  // The header is the first line that names a time column; line 1 is usually metadata.
  // Quotes are ignored here: a file re-saved by Excel quotes every name.
  const h = lines.findIndex((l) =>
    /(^|[.,])(start_time|day_time|create_time|bedtime)(,|$)/.test(
      l.replace(/"/g, ""),
    ),
  );
  if (h === -1) return null;
  const header = splitLine(lines[h]).map((c) => c.toLowerCase());
  const col = (...names: string[]) => {
    for (const name of names) {
      const i = header.findIndex((c) => c === name || c.endsWith(`.${name}`));
      if (i !== -1) return i;
    }
    return -1;
  };
  return { rows: lines.slice(h + 1).map(splitLine), col, header };
}

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Milliseconds since 1970 (UTC) from Samsung's time formats. */
function parseMs(value: string): number {
  const v = value.trim();
  // Epoch milliseconds (most columns), or seconds in a few older files.
  if (/^\d{11,}$/.test(v)) return Number(v);
  if (/^\d{9,10}$/.test(v)) return Number(v) * 1000;
  // "2024-06-26 19:00:00.000", stored in UTC.
  const iso = Date.parse(
    v.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? "" : "Z"),
  );
  if (Number.isFinite(iso)) return iso;
  // Other spellings, e.g. "6/26/2024 7:00:00 PM": read them as UTC too.
  const loose = Date.parse(`${v} UTC`);
  return Number.isFinite(loose) ? loose : Date.parse(v);
}

/** "2024-06-26 19:00:00.000" (UTC) + "UTC+0530" → local Date expressed in UTC fields. */
function localTime(value: string, offset?: string): Date | null {
  if (!value) return null;
  const ms = parseMs(value);
  if (!Number.isFinite(ms)) return null;
  const m = /UTC([+-])(\d{2}):?(\d{2})/.exec(offset ?? "");
  const shift = m
    ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000
    : 0;
  return new Date(ms + shift);
}

const num = (v: string | undefined) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

/**
 * Read the CSV files out of a zipped Samsung Health export (web).
 * Only the files we use are unpacked, so even large exports are quick.
 */
export async function readSamsungZip(
  file: File,
): Promise<{ name: string; text: string }[]> {
  const { Unzip, UnzipInflate } = await import("fflate");
  const out: { name: string; text: string }[] = [];
  const pending: Promise<void>[] = [];
  const unzip = new Unzip((entry) => {
    if (!detectKind(entry.name)) {
      // Note other sleep files by name (not read), so the import can mention them.
      if (/sleep[^/]*\.csv$/i.test(entry.name))
        out.push({ name: entry.name.split("/").pop() ?? entry.name, text: "" });
      return;
    }
    const chunks: Uint8Array[] = [];
    pending.push(
      new Promise((resolve, reject) => {
        entry.ondata = (err, chunk, final) => {
          if (err) return reject(err);
          chunks.push(chunk);
          if (final) {
            out.push({
              name: entry.name.split("/").pop() ?? entry.name,
              text: new TextDecoder().decode(concat(chunks)),
            });
            resolve();
          }
        };
      }),
    );
    entry.start();
  });
  unzip.register(UnzipInflate);
  const reader = file.stream().getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      unzip.push(new Uint8Array(0), true);
      break;
    }
    unzip.push(value);
  }
  await Promise.all(pending);
  return out;
}

function concat(chunks: Uint8Array[]) {
  const all = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0));
  let i = 0;
  for (const c of chunks) {
    all.set(c, i);
    i += c.length;
  }
  return all;
}

/** Total length of time periods, counting overlapping parts once. */
function mergedLength(spans: [number, number][]) {
  const sorted = [...spans].sort((x, y) => x[0] - y[0]);
  let total = 0;
  let [cs, ce] = sorted[0] ?? [0, 0];
  for (const [s, e] of sorted.slice(1)) {
    if (s <= ce) ce = Math.max(ce, e);
    else {
      total += ce - cs;
      [cs, ce] = [s, e];
    }
  }
  return total + (ce - cs);
}

export function parseSamsungFiles(
  files: { name: string; text: string }[],
): ImportResult {
  const days: Record<string, DayLog> = {};
  const weightByDay = new Map<string, number>();
  const stepRows = new Map<string, { all?: number; max: number }>();
  const stepSessions = new Map<string, number>();
  // Sleep periods per wake-up day. Overlaps (the same night saved by the phone
  // and the watch, or in two files) are merged so nothing counts twice.
  const sleepSpans = new Map<string, [number, number][]>();
  const exerciseMs = new Map<string, number>();
  const waterMl = new Map<string, number>();
  const result: ImportResult = { days, weights: [], files: [], skipped: [] };

  for (const f of files) {
    const kind = detectKind(f.name);
    const t = kind ? table(f.text) : null;
    if (!kind || !t) {
      result.skipped.push(f.name);
      continue;
    }
    let rows = 0;
    const off = t.col("time_offset");

    if (
      kind === "steps" &&
      f.name.toLowerCase().includes("pedometer_step_count")
    ) {
      // Walking sessions: add them up per local day.
      const start = t.col("start_time", "create_time");
      const count = t.col("count", "step_count");
      for (const r of t.rows) {
        const d = localTime(r[start], r[off]);
        const n = num(r[count]);
        if (!d || !(n > 0)) continue;
        stepSessions.set(keyOf(d), (stepSessions.get(keyOf(d)) ?? 0) + n);
        rows++;
      }
    } else if (kind === "steps") {
      const day = t.col("day_time", "start_time", "create_time");
      const count = t.col("count", "step_count");
      const src = t.col("source_type");
      for (const r of t.rows) {
        const ms = r[day] ? parseMs(r[day]) : NaN;
        const c = num(r[count]);
        if (!Number.isFinite(ms) || !Number.isFinite(c)) continue;
        // day_time is the start of the day; read it as a calendar date.
        const k = keyOf(new Date(ms));
        const cur = stepRows.get(k) ?? { max: 0 };
        // source_type -2 is Samsung's "all devices combined" row.
        if (src !== -1 && r[src] === "-2") cur.all = c;
        cur.max = Math.max(cur.max, c);
        stepRows.set(k, cur);
        rows++;
      }
    } else if (kind === "weight") {
      const start = t.col("start_time", "create_time");
      const w = t.col("weight");
      for (const r of t.rows) {
        const d = localTime(r[start], r[off]);
        const kg = num(r[w]);
        if (!d || !(kg >= 25 && kg <= 350)) continue;
        weightByDay.set(keyOf(d), Math.round(kg * 10) / 10);
        rows++;
      }
    } else if (kind === "sleep") {
      const s = t.col("start_time", "bedtime");
      const e = t.col("end_time", "wake_up_time");
      const dur = t.col("sleep_duration", "duration");
      for (const r of t.rows) {
        const a = localTime(r[s], r[off]);
        let b = e !== -1 ? localTime(r[e], r[off]) : null;
        // No end time: use the duration (minutes in sleep files, ms elsewhere).
        if (!b && a && dur !== -1) {
          const d = num(r[dur]);
          if (d > 0) b = new Date(a.getTime() + (d > 24 * 60 ? d : d * 60_000));
        }
        if (!a || !b || b <= a || b.getTime() - a.getTime() > 20 * 3_600_000)
          continue;
        const k = keyOf(b); // sleep counts for the morning you wake up
        const list = sleepSpans.get(k) ?? [];
        list.push([a.getTime(), b.getTime()]);
        sleepSpans.set(k, list);
        rows++;
      }
    } else if (kind === "exercise") {
      const s = t.col("start_time");
      const dur = t.col("duration");
      const e = t.col("end_time");
      for (const r of t.rows) {
        const a = localTime(r[s], r[off]);
        if (!a) continue;
        let ms = num(r[dur]);
        if (!Number.isFinite(ms) && e !== -1) {
          const b = localTime(r[e], r[off]);
          ms = b ? b.getTime() - a.getTime() : NaN;
        }
        if (!(ms > 0)) continue;
        exerciseMs.set(keyOf(a), (exerciseMs.get(keyOf(a)) ?? 0) + ms);
        rows++;
      }
    } else if (kind === "water") {
      const s = t.col("start_time", "create_time");
      const amt = t.col("amount");
      for (const r of t.rows) {
        const d = localTime(r[s], r[off]);
        const ml = num(r[amt]);
        if (!d || !(ml > 0)) continue;
        waterMl.set(keyOf(d), (waterMl.get(keyOf(d)) ?? 0) + ml);
        rows++;
      }
    }
    // Column names of a sleep file we couldn't read, to explain what's in it.
    result.files.push({
      name: f.name,
      kind,
      rows,
      ...(kind === "sleep" && rows === 0 ? { columns: t.header } : {}),
    });
  }

  const put = (k: string, patch: DayLog) =>
    (days[k] = { ...days[k], ...patch });
  for (const [k, v] of stepRows) put(k, { steps: Math.round(v.all ?? v.max) });
  for (const [k, n] of stepSessions)
    if (!stepRows.has(k)) put(k, { steps: Math.round(n) });
  for (const [k, spans] of sleepSpans) {
    const ms = mergedLength(spans);
    if (ms > 0)
      put(k, {
        sleepHours: Math.min(16, Math.round((ms / 3_600_000) * 4) / 4),
      });
  }
  for (const [k, ms] of exerciseMs)
    put(k, { activeMinutes: Math.min(600, Math.round(ms / 60_000)) });
  for (const [k, ml] of waterMl)
    put(k, { waterMl: Math.min(10_000, Math.round(ml)) });
  result.weights = [...weightByDay.entries()]
    .map(([date, kg]) => ({ date, kg }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return result;
}
