// Backups and spreadsheet export. Everything also syncs to the account.
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { View } from "react-native";

import { Button, Notice, Row, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Backup, backupSupported, exportBackup, exportCsv, readBackup, restoreBackup } from "@/lib/backup";
import { useStore } from "@/lib/store";
import { Source } from "./Source";

type Restore = { backup: Backup; summary: ReturnType<typeof readBackup>["summary"] };

export function YourData() {
  const { c } = useTheme();
  const demo = useStore((s) => s.demo);
  const [note, setNote] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [restore, setRestore] = useState<Restore | null>(null);

  const pick = async () => {
    setNote(null);
    const res = await DocumentPicker.getDocumentAsync({ multiple: false, type: ["application/json", "*/*"] });
    const a = res.assets?.[0];
    if (res.canceled || !a) return;
    try {
      const file = (a as { file?: File }).file;
      setRestore(readBackup(file ? await file.text() : await (await fetch(a.uri)).text()));
    } catch (e) {
      setNote({ tone: "danger", text: e instanceof Error ? e.message : "Couldn't read that file." });
    }
  };

  const saved = (from?: string) =>
    from ? new Date(from).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "earlier";

  return (
    <>
      <Source
        icon="cloud-done-outline"
        color={c.primary}
        name="Your data"
        status="active"
        statusLabel={demo ? "Sample data" : "Synced"}
        what={
          demo
            ? "Sample data, on this device only."
            : "Everything you log is saved on this device and in your account, so it follows you to your other devices. Keep your own copy too, or open it in a spreadsheet."
        }
      >
        <View style={{ gap: SPACE.md }}>
          {backupSupported ? (
            <Row gap={10} wrap>
              <Button
                label="Download backup"
                icon="download-outline"
                onPress={() => {
                  const r = exportBackup();
                  setNote({ tone: "success", text: `Backup saved with ${r.meals} meals, ${r.workouts} workouts and ${r.days} days of activity.` });
                }}
              />
              <Button label="Restore a backup" icon="refresh" variant="secondary" onPress={pick} />
              <Button label="Daily totals (CSV)" icon="grid-outline" variant="plain" onPress={() => setNote({ tone: "success", text: `Spreadsheet saved with ${exportCsv()} days.` })} />
            </Row>
          ) : (
            <Txt variant="caption" tone="muted">
              Backup files are available in the web app. Your account keeps everything in sync either way.
            </Txt>
          )}
          {note ? <Notice tone={note.tone}>{note.text}</Notice> : null}
        </View>
      </Source>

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
              setNote({ tone: "success", text: "Backup restored." });
            }}
          />
        }
      >
        {restore && (
          <>
            <Txt variant="body" tone="muted">
              Saved {saved(restore.summary.from)}. It holds {restore.summary.meals} meals, {restore.summary.workouts} workouts, {restore.summary.days} days of activity and{" "}
              {restore.summary.weights} weigh-ins.
            </Txt>
            <Txt variant="caption" tone="muted">{restore.summary.includesPreferences
              ? "This file includes your training plan, health settings and food preferences."
              : "This file may be missing your training plan, health settings or food preferences."}</Txt>
            <Txt variant="body">Data included in this file replaces the matching data on this device and syncs to your account. Download a current backup first if you want to keep it.</Txt>
          </>
        )}
      </Sheet>
    </>
  );
}
