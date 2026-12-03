// What an export holds, before anything is saved.
import { StyleSheet, View } from "react-native";

import { Button, Dot, Row, Segmented, Sheet, Txt } from "@/components/ui";
import { DATA, RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber } from "@/lib/date";
import { dateRange, importCounts, importKeys, sleepNote, staleNote } from "@/lib/importers/notes";
import type { HealthImport } from "./useHealthImport";

export function ImportPreviewSheet({ imp }: { imp: HealthImport }) {
  const { c } = useTheme();
  const { preview, source } = imp;
  const keys = preview ? importKeys(preview) : [];
  const counts = preview ? importCounts(preview) : null;
  const stale = staleNote(keys);
  const apple = source === "Apple Health";

  return (
    <Sheet visible={!!preview} onClose={imp.cancel} title={`Import from ${source}`} footer={<Button label="Import" full size="lg" onPress={imp.confirm} />}>
      {preview && counts && (
        <>
          <Txt variant="body" tone="muted">
            {dateRange(keys)}
          </Txt>
          {stale ? (
            <Txt variant="caption" tone="danger">
              {stale}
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
              <View key={label} style={[styles.count, { backgroundColor: c.canvas }]}>
                <Row gap={6}>
                  <Dot color={color} size={7} />
                  <Txt variant="captionStrong" tone="muted">
                    {label}
                  </Txt>
                </Row>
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
            value={imp.mode}
            onChange={imp.setMode}
            options={[
              { value: "replace", label: apple ? "Use Apple’s" : "Use Samsung’s" },
              { value: "keep", label: "Keep mine" },
            ]}
          />
          <Txt variant="footnote" tone="subtle">
            {apple ? "Read from your Health export" : `Read from ${preview.files.length} ${preview.files.length === 1 ? "file" : "files"}`}
            {preview.skipped.length ? `; ${preview.skipped.length} other ${preview.skipped.length === 1 ? "file" : "files"} skipped` : ""}.
          </Txt>
          {!apple && counts.sleep === 0 ? (
            <Txt variant="caption" tone="muted">
              Sleep: {sleepNote(preview)}
            </Txt>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  counts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  count: { flexGrow: 1, flexBasis: "30%", padding: 12, borderRadius: RADIUS.md, gap: 2 },
});
