// Reading a Samsung Health or Apple Health export: pick the files, parse them
// on the device, show a preview, then save. The parsers load only when a file
// is picked, so the Connections screen opens quickly.
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";

import { importDone, importKeys } from "@/lib/importers/notes";
import type { ImportResult } from "@/lib/importers/samsung";
import { useStore } from "@/lib/store";

export type HealthSource = "Samsung Health" | "Apple Health";

type Picked = { name: string; file?: File; uri?: string };
const isCsv = (name: string) => /\.csv$/i.test(name);

export function useHealthImport() {
  const importData = useStore((s) => s.importData);
  const setLastImport = useStore((s) => s.setLastImport);

  const [source, setSource] = useState<HealthSource>("Samsung Health");
  const [preview, setPreview] = useState<ImportResult | null>(null);
  // Imported device data is usually more accurate than numbers typed in, so it wins by default.
  const [mode, setMode] = useState<"keep" | "replace">("replace");
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<{ source: HealthSource; text: string } | null>(null);
  const [done, setDone] = useState<{ source: HealthSource; text: string } | null>(null);

  const start = (s: HealthSource) => {
    setError(null);
    setDone(null);
    setSource(s);
  };
  const fail = (s: HealthSource, text: string) => setError({ source: s, text });

  async function readSamsung(picked: Picked[]) {
    setReading(true);
    try {
      const { readSamsungZip, parseSamsungFiles } = await import("@/lib/importers/samsung");
      const files: { name: string; text: string }[] = [];
      for (const a of picked) {
        if (/\.zip$/i.test(a.name) && a.file) files.push(...(await readSamsungZip(a.file)));
        else if (isCsv(a.name)) files.push({ name: a.name, text: a.file ? await a.file.text() : await (await fetch(a.uri!)).text() });
      }
      const r = parseSamsungFiles(files);
      if (r.files.length === 0) {
        fail("Samsung Health", "None of those look like Samsung Health export files. Pick the CSV files from the exported folder (their names start with com.samsung).");
      } else setPreview(r);
    } catch {
      fail("Samsung Health", "Couldn't read those files. Try picking them again.");
    } finally {
      setReading(false);
    }
  }

  /** CSV files or a .zip of the export (any platform). */
  async function pickSamsungFiles() {
    start("Samsung Health");
    const res = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
      type: ["text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "application/zip", "*/*"],
    });
    if (res.canceled || !res.assets?.length) return;
    await readSamsung(res.assets.map((a) => ({ name: a.name, file: (a as { file?: File }).file, uri: a.uri })));
  }

  /** Web: the whole exported "Samsung Health" folder in one go. */
  function pickSamsungFolder() {
    start("Samsung Health");
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.setAttribute("webkitdirectory", "");
    input.onchange = () => {
      const list = Array.from(input.files ?? []).filter((f) => isCsv(f.name));
      if (!list.length) return fail("Samsung Health", "That folder has no Samsung Health CSV files. Pick the folder named like “samsunghealth_yourname_2026…”.");
      void readSamsung(list.map((f) => ({ name: f.name, file: f })));
    };
    input.click();
  }

  /** Apple's export.zip (or export.xml). Web only: it's read in the browser. */
  async function pickApple() {
    start("Apple Health");
    const res = await DocumentPicker.getDocumentAsync({ multiple: false, copyToCacheDirectory: false, type: ["application/zip", "application/xml", "text/xml", "*/*"] });
    const a = res.assets?.[0];
    if (res.canceled || !a) return;
    const file = (a as { file?: File }).file;
    if (!file) return fail("Apple Health", "Open this page in a browser to import an Apple Health export.");
    if (!/\.(zip|xml)$/i.test(file.name)) return fail("Apple Health", "Pick export.zip (or export.xml) from the Health app export.");
    setProgress(0);
    try {
      const { parseAppleHealthFile } = await import("@/lib/importers/apple");
      const r = await parseAppleHealthFile(file, setProgress);
      if (!Object.keys(r.days).length && !r.weights.length) fail("Apple Health", "No steps, sleep, weight, exercise or water found in that export.");
      else setPreview(r);
    } catch (e) {
      fail("Apple Health", e instanceof Error ? e.message : "Couldn't read that export.");
    } finally {
      setProgress(null);
    }
  }

  /** Save the previewed import. */
  function confirm() {
    if (!preview) return;
    const r = importData({ days: preview.days, weights: preview.weights }, mode === "replace", source);
    setLastImport({ source, at: Date.now(), days: r.days, weights: r.weights });
    setDone({ source, text: importDone(source, r, importKeys(preview)) });
    setPreview(null);
  }

  return {
    source,
    preview,
    mode,
    setMode,
    reading,
    progress,
    /** The error or result for one source's card. */
    errorFor: (s: HealthSource) => (error?.source === s ? error.text : ""),
    doneFor: (s: HealthSource) => (done?.source === s ? done.text : ""),
    pickSamsungFiles,
    pickSamsungFolder,
    pickApple,
    confirm,
    cancel: () => setPreview(null),
  };
}

export type HealthImport = ReturnType<typeof useHealthImport>;
