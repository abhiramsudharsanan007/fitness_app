import { Ionicons } from "@/components/ui/Icon";
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import { ComponentProps, ReactNode, useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";

import {
  Button,
  Card,
  Cell,
  Grid,
  Meter,
  Screen,
  Segmented,
  Sheet,
  Txt,
} from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { serverStatus, ServerStatus } from "@/lib/api";
import { addDays, dateKey, formatNumber, fromKey } from "@/lib/date";
import {
  Backup,
  backupSupported,
  exportBackup,
  exportCsv,
  readBackup,
  restoreBackup,
} from "@/lib/backup";
// The importers load only when a file is picked, so this screen opens quickly.
import type { ImportResult } from "@/lib/importers/samsung";
import { DayLog, DaySources, useStore } from "@/lib/store";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Status = "active" | "ready" | "soon" | "off";

function StatusPill({ status, label }: { status: Status; label: string }) {
  const { c } = useTheme();
  const color = {
    active: c.success,
    ready: c.primary,
    soon: c.inkSubtle,
    off: c.danger,
  }[status];
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <View style={[styles.pillDot, { backgroundColor: color }]} />
      <Txt variant="footnote" color={color}>
        {label}
      </Txt>
    </View>
  );
}

function Source({
  icon,
  color,
  name,
  status,
  statusLabel,
  what,
  children,
}: {
  icon: IconName;
  color: string;
  name: string;
  status: Status;
  statusLabel: string;
  what: string;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Card style={{ flexGrow: 1 }}>
      <View style={{ gap: SPACE.md }}>
        <View style={styles.sourceHead}>
          <View style={[styles.icon, { backgroundColor: `${color}22` }]}>
            <Ionicons name={icon} size={22} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{name}</Txt>
            <Txt variant="caption" tone="muted">
              {what}
            </Txt>
          </View>
          <StatusPill status={status} label={statusLabel} />
        </View>
        {children ? (
          <View style={[styles.sourceBody, { borderTopColor: c.hairline }]}>
            {children}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const Steps = ({ items }: { items: string[] }) => (
  <View style={{ gap: 6 }}>
    {items.map((t, i) => (
      <View key={i} style={{ flexDirection: "row", gap: 10 }}>
        <Txt variant="captionStrong" tone="muted" num style={{ width: 16 }}>
          {i + 1}.
        </Txt>
        <Txt variant="caption" style={{ flex: 1 }}>
          {t}
        </Txt>
      </View>
    ))}
  </View>
);

const detectCsv = (name: string) => /\.csv$/i.test(name);

/** Why a Samsung export brought in no sleep, in plain words. */
function SleepNote({ preview }: { preview: ImportResult }) {
  const sleepFile = preview.files.find((f) => f.kind === "sleep");
  const others = preview.skipped.filter((n) => /sleep/i.test(n));
  const short = (name: string) =>
    name.replace(/^com\.samsung\.(s)?health\./, "").replace(/\.\d+\.csv$/, "");
  const text = sleepFile
    ? `Found ${short(sleepFile.name)} but no nights in it${
        sleepFile.columns?.length
          ? `. Its columns are: ${sleepFile.columns
              .map((c) => c.split(".").pop())
              .slice(0, 12)
              .join(", ")}`
          : ""
      }.`
    : `No sleep in this export. Samsung Health saves sleep only when a Galaxy Watch or Ring tracks it, or when you add it by hand in the app${
        others.length
          ? `. Other sleep files found: ${others.map(short).join(", ")}`
          : ""
      }.`;
  return (
    <Txt variant="caption" tone="muted">
      Sleep: {text}
    </Txt>
  );
}

/** The most recent days that hold values from `source`, so an import is visible right away. */
function ImportedDays({
  source,
  days,
  sources,
}: {
  source: string;
  days: Record<string, DayLog>;
  sources: Record<string, DaySources>;
}) {
  const { c } = useTheme();
  const [all, setAll] = useState(false);
  const keys = Object.keys(sources)
    .filter((k) => Object.values(sources[k]).includes(source))
    .sort()
    .reverse();
  if (!keys.length) return null;
  const shown = all ? keys.slice(0, 60) : keys.slice(0, 7);
  const cell = (k: string, f: keyof DayLog, fmt: (v: number) => string) =>
    sources[k]?.[f] === source && days[k]?.[f] ? fmt(days[k][f]!) : "–";
  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Txt variant="captionStrong">From {source}</Txt>
        <Button
          label="See in Trends"
          variant="plain"
          size="sm"
          onPress={() => router.navigate("/trends")}
        />
      </View>
      <View style={[styles.table, { borderColor: c.hairline }]}>
        <View style={[styles.tr, { backgroundColor: c.canvas }]}>
          {["Day", "Steps", "Sleep", "Exercise", "Water"].map((h, i) => (
            <Txt
              key={h}
              variant="footnote"
              tone="muted"
              style={[styles.td, i === 0 && styles.tdFirst]}
            >
              {h}
            </Txt>
          ))}
        </View>
        {shown.map((k) => (
          <View
            key={k}
            style={[
              styles.tr,
              {
                borderTopColor: c.hairline,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <Txt variant="footnote" style={[styles.td, styles.tdFirst]} num>
              {fromKey(k).toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
              })}
            </Txt>
            <Txt variant="footnote" style={styles.td} num>
              {cell(k, "steps", (v) => formatNumber(v))}
            </Txt>
            <Txt variant="footnote" style={styles.td} num>
              {cell(k, "sleepHours", (v) => `${formatNumber(v, 2)} h`)}
            </Txt>
            <Txt variant="footnote" style={styles.td} num>
              {cell(k, "activeMinutes", (v) => `${v} min`)}
            </Txt>
            <Txt variant="footnote" style={styles.td} num>
              {cell(k, "waterMl", (v) => `${formatNumber(v / 1000, 2)} L`)}
            </Txt>
          </View>
        ))}
      </View>
      {keys.length > 7 && (
        <Button
          label={
            all ? "Show fewer" : `Show more (${keys.length} days in total)`
          }
          variant="plain"
          size="sm"
          onPress={() => setAll(!all)}
        />
      )}
    </View>
  );
}

function Done({ text }: { text: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.done, { backgroundColor: c.canvas }]}>
      <Ionicons name="checkmark-circle" size={18} color={c.success} />
      <Txt variant="caption" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

const range = (keys: string[]) => {
  if (!keys.length) return "";
  const s = [...keys].sort();
  const f = (k: string) =>
    fromKey(k).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return `${f(s[0])} to ${f(s[s.length - 1])}`;
};

/** The newest day in an import, and a note if it's too old to show on Today. */
function staleNote(keys: string[]) {
  if (!keys.length) return "";
  const newest = [...keys].sort().pop()!;
  if (newest >= dateKey(addDays(new Date(), -2))) return "";
  const day = fromKey(newest).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `The newest data in this export is from ${day}, so Today and this week's rings won't show it. Export again from Samsung Health to bring in recent days, or see older days in Trends (3 months) and in the table here.`;
}

export default function Connections() {
  const { c } = useTheme();
  const importData = useStore((s) => s.importData);
  const lastImport = useStore((s) => s.lastImport);
  const setLastImport = useStore((s) => s.setLastImport);

  const [server, setServer] = useState<ServerStatus | null | undefined>(
    undefined,
  );
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [importing, setImporting] = useState<"Samsung Health" | "Apple Health">(
    "Samsung Health",
  );
  const [appleProgress, setAppleProgress] = useState<number | null>(null);
  const [appleError, setAppleError] = useState("");
  const [restore, setRestore] = useState<{
    backup: Backup;
    summary: ReturnType<typeof readBackup>["summary"];
  } | null>(null);
  const [dataNote, setDataNote] = useState("");
  // Imported device data is usually more accurate than numbers typed in, so it wins by default.
  const [mode, setMode] = useState<"keep" | "replace">("replace");
  const daySources = useStore((s) => s.daySources);
  const days = useStore((s) => s.days);
  const [done, setDone] = useState("");

  useEffect(() => {
    serverStatus().then(setServer);
  }, []);

  const readSamsung = async (
    picked: { name: string; file?: File; uri?: string }[],
  ) => {
    setReading(true);
    try {
      const files: { name: string; text: string }[] = [];
      for (const a of picked) {
        if (/\.zip$/i.test(a.name) && a.file)
          files.push(
            ...(await (
              await import("@/lib/importers/samsung")
            ).readSamsungZip(a.file)),
          );
        else if (/\.csv$/i.test(a.name))
          files.push({
            name: a.name,
            text: a.file
              ? await a.file.text()
              : await (await fetch(a.uri!)).text(),
          });
      }
      const { parseSamsungFiles } = await import("@/lib/importers/samsung");
      const r = parseSamsungFiles(files);
      if (r.files.length === 0) {
        setError(
          "None of those look like Samsung Health export files. Pick the CSV files from the exported folder (their names start with com.samsung).",
        );
      } else {
        setImporting("Samsung Health");
        setPreview(r);
      }
    } catch {
      setError("Couldn't read those files. Try picking them again.");
    } finally {
      setReading(false);
    }
  };

  const choose = async () => {
    setError("");
    setDone("");
    const res = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
      type: [
        "text/csv",
        "text/comma-separated-values",
        "application/vnd.ms-excel",
        "application/zip",
        "*/*",
      ],
    });
    if (res.canceled || !res.assets?.length) return;
    await readSamsung(
      res.assets.map((a) => ({
        name: a.name,
        file: (a as { file?: File }).file,
        uri: a.uri,
      })),
    );
  };

  /** Web: pick the whole exported "Samsung Health" folder in one go. */
  const chooseFolder = () => {
    setError("");
    setDone("");
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.setAttribute("webkitdirectory", "");
    input.onchange = () => {
      const list = Array.from(input.files ?? []).filter((f) =>
        detectCsv(f.name),
      );
      if (!list.length)
        return setError(
          "That folder has no Samsung Health CSV files. Pick the folder named like “samsunghealth_yourname_2026…”.",
        );
      readSamsung(list.map((f) => ({ name: f.name, file: f })));
    };
    input.click();
  };

  const chooseApple = async () => {
    setAppleError("");
    setDone("");
    const res = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: false,
      type: ["application/zip", "application/xml", "text/xml", "*/*"],
    });
    const a = res.assets?.[0];
    const file = (a as { file?: File } | undefined)?.file;
    if (res.canceled || !a) return;
    if (!file)
      return setAppleError(
        "Open this page in a browser to import an Apple Health export.",
      );
    if (!/\.(zip|xml)$/i.test(file.name))
      return setAppleError(
        "Pick export.zip (or export.xml) from the Health app export.",
      );
    setAppleProgress(0);
    try {
      const { parseAppleHealthFile } = await import("@/lib/importers/apple");
      const r = await parseAppleHealthFile(file, setAppleProgress);
      if (!Object.keys(r.days).length && !r.weights.length)
        setAppleError(
          "No steps, sleep, weight, exercise or water found in that export.",
        );
      else {
        setImporting("Apple Health");
        setPreview(r);
      }
    } catch (e) {
      setAppleError(
        e instanceof Error ? e.message : "Couldn't read that export.",
      );
    } finally {
      setAppleProgress(null);
    }
  };

  const confirm = () => {
    if (!preview) return;
    const r = importData(
      { days: preview.days, weights: preview.weights },
      mode === "replace",
      importing,
    );
    const v = {
      source: importing,
      at: Date.now(),
      days: r.days,
      weights: r.weights,
    };
    const stale = staleNote([
      ...Object.keys(preview.days),
      ...preview.weights.map((w) => w.date),
    ]);
    setLastImport(v);
    setDone(
      r.days || r.weights
        ? `Imported ${r.days} ${r.days === 1 ? "day" : "days"} and ${r.weights} ${r.weights === 1 ? "weigh-in" : "weigh-ins"} from ${importing}. ${stale ? "" : " Today, Trends and your rings now use them."}${r.skipped ? ` ${r.skipped} values were kept as you had them.` : ""}${stale ? ` ${stale}` : ""}`
        : `Nothing changed: every day in the export already had your own numbers. Import again and choose “Use ${importing === "Apple Health" ? "Apple’s" : "Samsung’s"}” to replace them.`,
    );
    setPreview(null);
  };

  const chooseBackup = async () => {
    setDataNote("");
    const res = await DocumentPicker.getDocumentAsync({
      multiple: false,
      type: ["application/json", "*/*"],
    });
    const a = res.assets?.[0];
    if (res.canceled || !a) return;
    try {
      const file = (a as { file?: File }).file;
      const text = file ? await file.text() : await (await fetch(a.uri)).text();
      setRestore(readBackup(text));
    } catch (e) {
      setDataNote(e instanceof Error ? e.message : "Couldn't read that file.");
    }
  };

  const counts = preview
    ? {
        steps: Object.values(preview.days).filter((d) => d.steps).length,
        sleep: Object.values(preview.days).filter((d) => d.sleepHours).length,
        exercise: Object.values(preview.days).filter((d) => d.activeMinutes)
          .length,
        water: Object.values(preview.days).filter((d) => d.waterMl).length,
        weights: preview.weights.length,
      }
    : null;

  const aiStatus: Status =
    server === undefined ? "soon" : server?.aiReady ? "active" : "off";
  const samsungImported = lastImport?.source === "Samsung Health";
  const appleImported = lastImport?.source === "Apple Health";
  const activeCount =
    3 +
    (server?.aiReady ? 1 : 0) +
    (server?.aiFallback ? 1 : 0) +
    (lastImport ? 1 : 0);

  return (
    <Screen
      title="Connections"
      subtitle="Everything that feeds your health data"
      action={
        <Button
          label="Done"
          variant="plain"
          onPress={() => router.navigate("/body")}
        />
      }
    >
      <View style={{ gap: SPACE.stack }}>
        {/* ── Hero ── */}
        <View style={[styles.hero, { backgroundColor: c.tile }]}>
          <View style={styles.heroIcons}>
            {[
              { icon: "fitness" as IconName, color: DATA.steps },
              { icon: "heart" as IconName, color: DATA.training },
              { icon: "barcode" as IconName, color: DATA.calories },
              { icon: "sparkles" as IconName, color: DATA.sleep },
              { icon: "logo-android" as IconName, color: DATA.water },
            ].map((x, i) => (
              <View
                key={i}
                style={[
                  styles.heroIcon,
                  {
                    backgroundColor: `${x.color}26`,
                    marginLeft: i ? -10 : 0,
                    borderColor: c.tile,
                  },
                ]}
              >
                <Ionicons name={x.icon} size={20} color={x.color} />
              </View>
            ))}
          </View>
          <Txt variant="title" tone="onTile" style={{ maxWidth: 560 }}>
            Your data, from wherever it lives.
          </Txt>
          <Txt variant="body" tone="onTileMuted" style={{ maxWidth: 560 }}>
            Bring in steps, sleep and weight from Samsung Health or Apple
            Health, look up foods in open nutrition databases, and let AI turn
            photos into nutrition. All free, all under your control.
          </Txt>
          <Txt variant="captionStrong" tone="onTile" num>
            {activeCount} active
          </Txt>
        </View>

        {/* ── Samsung Health ── */}
        <Source
          icon="fitness"
          color={DATA.steps}
          name="Samsung Health"
          status={samsungImported ? "active" : "ready"}
          statusLabel={samsungImported ? "Imported" : "Import"}
          what="Steps, sleep, weight, exercise and water from your Galaxy phone or watch"
        >
          <View style={{ gap: SPACE.md }}>
            {lastImport && samsungImported && (
              <Txt variant="caption" tone="muted" num>
                Last import{" "}
                {new Date(lastImport.at).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
                : {lastImport.days} days, {lastImport.weights} weigh-ins.
              </Txt>
            )}
            <Steps
              items={[
                "On your phone, open Samsung Health, tap the menu, then Settings.",
                "Tap Download personal data and confirm. It saves a folder of CSV files to Downloads › Samsung Health.",
                "Choose that folder here (or the CSV files in it, or a .zip of it). Anything we don't use is skipped. It's read on this device, never uploaded.",
              ]}
            />
            <View
              style={{
                flexDirection: "row",
                gap: 10,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              {Platform.OS === "web" && (
                <Button
                  label="Choose the export folder"
                  icon="folder-open-outline"
                  onPress={chooseFolder}
                  loading={reading}
                />
              )}
              <Button
                label={
                  Platform.OS === "web"
                    ? "Choose files or a .zip"
                    : "Choose exported files"
                }
                icon="document-outline"
                variant={Platform.OS === "web" ? "secondary" : "primary"}
                onPress={choose}
                disabled={reading}
              />
            </View>
            {error ? (
              <Txt variant="caption" tone="danger">
                {error}
              </Txt>
            ) : null}
            {done && importing === "Samsung Health" ? (
              <Done text={done} />
            ) : null}
            <ImportedDays
              source="Samsung Health"
              days={days}
              sources={daySources}
            />
            <Txt variant="footnote" tone="subtle">
              Samsung doesn’t offer a web connection. Automatic sync comes with
              the Android app through Health Connect.
            </Txt>
          </View>
        </Source>

        {/* ── Apple Health ── */}
        <Source
          icon="heart"
          color={DATA.training}
          name="Apple Health"
          status={appleImported ? "active" : "ready"}
          statusLabel={appleImported ? "Imported" : "Import"}
          what="Steps, sleep, weight, exercise minutes and water from your iPhone or Apple Watch"
        >
          <View style={{ gap: SPACE.md }}>
            {lastImport && appleImported && (
              <Txt variant="caption" tone="muted" num>
                Last import{" "}
                {new Date(lastImport.at).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
                : {lastImport.days} days, {lastImport.weights} weigh-ins.
              </Txt>
            )}
            <Steps
              items={[
                "On your iPhone, open the Health app and tap your profile picture.",
                "Tap Export All Health Data. It makes a file called export.zip; save it to Files or send it to this device.",
                "Choose export.zip here. Even large exports are read on this device in a minute or two, never uploaded.",
              ]}
            />
            {appleProgress !== null ? (
              <View style={{ gap: 6 }}>
                <Txt variant="caption" tone="muted" num>
                  Reading your export: {Math.round(appleProgress * 100)}%
                </Txt>
                <Meter
                  value={appleProgress}
                  max={1}
                  color={DATA.training}
                  height={6}
                />
              </View>
            ) : (
              <View
                style={{
                  flexDirection: "row",
                  gap: 10,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <Button
                  label="Choose export.zip"
                  icon="folder-open-outline"
                  onPress={chooseApple}
                  disabled={Platform.OS !== "web"}
                />
              </View>
            )}
            {appleError ? (
              <Txt variant="caption" tone="danger">
                {appleError}
              </Txt>
            ) : null}
            {done && importing === "Apple Health" ? <Done text={done} /> : null}
            <ImportedDays
              source="Apple Health"
              days={days}
              sources={daySources}
            />
            <Txt variant="footnote" tone="subtle">
              When the same walk is counted by your iPhone and your Watch, it’s
              counted once, like the Health app does.
            </Txt>
          </View>
        </Source>

        <Grid>
          <Cell>
            <Source
              icon="barcode"
              color={DATA.calories}
              name="Open Food Facts"
              status="active"
              statusLabel="Active"
              what="Exact label nutrition for 3 million+ packaged foods, by barcode or by name"
            >
              <Button
                label="Scan a packet"
                variant="plain"
                icon="arrow-forward"
                onPress={() => router.navigate("/food")}
              />
            </Source>
          </Cell>
          <Cell>
            <Source
              icon="leaf"
              color={DATA.steps}
              name="USDA FoodData Central"
              status="active"
              statusLabel="Active"
              what="Lab-measured nutrition for thousands of everyday foods, used by Search in Eat"
            >
              <Txt variant="caption" tone="muted">
                Plus about 100 common Indian and international foods built into
                the app, which work offline. No AI tokens used.
              </Txt>
            </Source>
          </Cell>
          <Cell>
            <Source
              icon="sparkles"
              color={DATA.sleep}
              name={`Google Gemini${server?.aiModel ? ` (${server.aiModel})` : ""}`}
              status={aiStatus}
              statusLabel={
                server === undefined
                  ? "Checking"
                  : server?.aiReady
                    ? "Active"
                    : "Not set up"
              }
              what="Reads meal photos and descriptions, powers the coach and weekly review"
            >
              <Txt variant="caption" tone="muted">
                Photos are shrunk on your device and read at low resolution:
                about 400 tokens per meal photo, and repeats are free.
              </Txt>
            </Source>
          </Cell>
          <Cell>
            <Source
              icon="flash"
              color={DATA.training}
              name="Groq (Llama)"
              status={server?.aiFallback ? "active" : "soon"}
              statusLabel={server?.aiFallback ? "Standby" : "Optional"}
              what="Free backup AI for text and photos when Gemini is busy"
            >
              <Txt variant="caption" tone="muted">
                {server?.aiFallback
                  ? "Takes over automatically if Gemini hits its limit."
                  : "Add a free GROQ_API_KEY to backend/.env to switch it on."}
              </Txt>
            </Source>
          </Cell>
          <Cell>
            <Source
              icon="logo-android"
              color={DATA.water}
              name="Health Connect"
              status="soon"
              statusLabel="Android app"
              what="Automatic sync with Samsung Health, Google Fit, Fitbit and more on Android"
            >
              <Txt variant="caption" tone="muted">
                Arrives with the Android build of this app. Samsung Health
                already shares its data with Health Connect on your phone.
              </Txt>
            </Source>
          </Cell>
          <Cell>
            <Source
              icon="bicycle"
              color="#FC4C02"
              name="Strava"
              status="soon"
              statusLabel="After accounts"
              what="Runs, rides and walks fill your Exercise ring automatically"
            >
              <Txt variant="caption" tone="muted">
                Needs secure accounts to store the link, which come next with
                Supabase.
              </Txt>
            </Source>
          </Cell>
        </Grid>

        {/* ── Your data ── */}
        <Source
          icon="cloud-download-outline"
          color={c.primary}
          name="Your data"
          status="active"
          statusLabel="On this device"
          what="Everything you log is stored on this device. Keep a copy, move it to another browser, or open it in a spreadsheet."
        >
          <View style={{ gap: SPACE.md }}>
            {backupSupported ? (
              <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                <Button
                  label="Download backup"
                  icon="download-outline"
                  onPress={() => {
                    const r = exportBackup();
                    setDataNote(
                      `Backup saved with ${r.meals} meals, ${r.workouts} workouts and ${r.days} days of activity.`,
                    );
                  }}
                />
                <Button
                  label="Restore a backup"
                  icon="refresh"
                  variant="secondary"
                  onPress={chooseBackup}
                />
                <Button
                  label="Daily totals (CSV)"
                  icon="grid-outline"
                  variant="plain"
                  onPress={() =>
                    setDataNote(`Spreadsheet saved with ${exportCsv()} days.`)
                  }
                />
              </View>
            ) : (
              <Txt variant="caption" tone="muted">
                Backups are available in the web app for now; your account syncs
                everything once sign-in moves to the cloud.
              </Txt>
            )}
            {dataNote ? <Done text={dataNote} /> : null}
          </View>
        </Source>
      </View>

      {/* ── Restore confirmation ── */}
      <Sheet
        visible={!!restore}
        onClose={() => setRestore(null)}
        title="Restore this backup?"
        footer={
          <Button
            label="Replace my data"
            destructive
            full
            size="lg"
            onPress={() => {
              if (!restore) return;
              restoreBackup(restore.backup);
              setRestore(null);
              setDataNote("Backup restored.");
            }}
          />
        }
      >
        {restore && (
          <>
            <Txt variant="body" tone="muted">
              Saved{" "}
              {restore.summary.from
                ? new Date(restore.summary.from).toLocaleString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "earlier"}
              . It holds {restore.summary.meals} meals,{" "}
              {restore.summary.workouts} workouts, {restore.summary.days} days
              of activity and {restore.summary.weights} weigh-ins.
            </Txt>
            <Txt variant="body">
              Everything logged on this device now is replaced. Download a
              backup first if you want to keep it.
            </Txt>
          </>
        )}
      </Sheet>

      {/* ── Import preview ── */}
      <Sheet
        visible={!!preview}
        onClose={() => setPreview(null)}
        title={`Import from ${importing}`}
        footer={<Button label="Import" full size="lg" onPress={confirm} />}
      >
        {preview && counts && (
          <>
            <Txt variant="body" tone="muted">
              {range([
                ...Object.keys(preview.days),
                ...preview.weights.map((w) => w.date),
              ])}
            </Txt>
            {staleNote([
              ...Object.keys(preview.days),
              ...preview.weights.map((w) => w.date),
            ]) ? (
              <Txt variant="caption" tone="danger">
                {staleNote([
                  ...Object.keys(preview.days),
                  ...preview.weights.map((w) => w.date),
                ])}
              </Txt>
            ) : null}
            <View style={styles.counts}>
              {(
                [
                  ["Steps", counts.steps, "days", DATA.steps],
                  ["Sleep", counts.sleep, "nights", DATA.sleep],
                  ["Exercise", counts.exercise, "days", DATA.training],
                  ["Water", counts.water, "days", DATA.water],
                  ["Weight", counts.weights, "weigh-ins", DATA.weight],
                ] as const
              ).map(([label, n, unit, color]) => (
                <View
                  key={label}
                  style={[styles.count, { backgroundColor: c.canvas }]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <View
                      style={[styles.pillDot, { backgroundColor: color }]}
                    />
                    <Txt variant="captionStrong" tone="muted">
                      {label}
                    </Txt>
                  </View>
                  <Txt variant="metricSm" num>
                    {formatNumber(n)}
                  </Txt>
                  <Txt variant="footnote" tone="muted">
                    {unit}
                  </Txt>
                </View>
              ))}
            </View>
            <Txt variant="bodyStrong">When a day already has a value</Txt>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                {
                  value: "replace",
                  label:
                    importing === "Apple Health"
                      ? "Use Apple’s"
                      : "Use Samsung’s",
                },
                { value: "keep", label: "Keep mine" },
              ]}
            />
            <Txt variant="footnote" tone="subtle">
              {importing === "Apple Health"
                ? "Read from your Health export"
                : `Read from ${preview.files.length} ${preview.files.length === 1 ? "file" : "files"}`}
              {preview.skipped.length
                ? `; ${preview.skipped.length} other ${preview.skipped.length === 1 ? "file" : "files"} skipped`
                : ""}
              .
            </Txt>
            {importing === "Samsung Health" && counts.sleep === 0 ? (
              <SleepNote preview={preview} />
            ) : null}
          </>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: RADIUS.xl, padding: SPACE.lg, gap: SPACE.sm },
  heroIcons: { flexDirection: "row", marginBottom: SPACE.sm },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
  },
  sourceHead: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  sourceBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pillDot: { width: 7, height: 7, borderRadius: 4 },
  done: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.md,
  },
  counts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  count: {
    flexGrow: 1,
    flexBasis: "30%",
    padding: 12,
    borderRadius: RADIUS.md,
    gap: 2,
  },
  table: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: RADIUS.md,
    overflow: "hidden",
  },
  tr: { flexDirection: "row", paddingVertical: 7, paddingHorizontal: 10 },
  td: { flex: 1, textAlign: "right" },
  tdFirst: { textAlign: "left", flex: 1.1 },
});
