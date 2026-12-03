// The most recent days that hold values from one source, so an import is
// visible right away.
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Row, Txt } from "@/components/ui";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, fromKey } from "@/lib/date";
import { DayLog, useStore } from "@/lib/store";

const COLUMNS: { label: string; field?: keyof DayLog; fmt?: (v: number) => string }[] = [
  { label: "Day" },
  { label: "Steps", field: "steps", fmt: (v) => formatNumber(v) },
  { label: "Sleep", field: "sleepHours", fmt: (v) => `${formatNumber(v, 2)} h` },
  { label: "Exercise", field: "activeMinutes", fmt: (v) => `${v} min` },
  { label: "Water", field: "waterMl", fmt: (v) => `${formatNumber(v / 1000, 2)} L` },
];

export function ImportedDays({ source }: { source: string }) {
  const { c } = useTheme();
  const days = useStore((s) => s.days);
  const sources = useStore((s) => s.daySources);
  const [all, setAll] = useState(false);

  const keys = Object.keys(sources)
    .filter((k) => Object.values(sources[k]).includes(source))
    .sort()
    .reverse();
  if (!keys.length) return null;
  const shown = keys.slice(0, all ? 60 : 7);

  return (
    <View style={{ gap: 6 }}>
      <Row justify="space-between">
        <Txt variant="captionStrong">From {source}</Txt>
        <Button label="See in Trends" variant="plain" size="sm" onPress={() => router.navigate("/trends")} />
      </Row>
      <View style={[styles.table, { borderColor: c.hairline }]}>
        <View style={[styles.tr, { backgroundColor: c.canvas }]}>
          {COLUMNS.map((col, i) => (
            <Txt key={col.label} variant="footnote" tone="muted" style={[styles.td, i === 0 && styles.tdFirst]}>
              {col.label}
            </Txt>
          ))}
        </View>
        {shown.map((k) => (
          <View key={k} style={[styles.tr, { borderTopColor: c.hairline, borderTopWidth: StyleSheet.hairlineWidth }]}>
            {COLUMNS.map((col, i) => {
              const v = col.field && sources[k]?.[col.field] === source ? days[k]?.[col.field] : undefined;
              const text = i === 0 ? fromKey(k).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : v ? col.fmt!(v) : "–";
              return (
                <Txt key={col.label} variant="footnote" num style={[styles.td, i === 0 && styles.tdFirst]}>
                  {text}
                </Txt>
              );
            })}
          </View>
        ))}
      </View>
      {keys.length > 7 && (
        <Button label={all ? "Show fewer" : `Show more (${keys.length} days in total)`} variant="plain" size="sm" onPress={() => setAll(!all)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: RADIUS.md, overflow: "hidden" },
  tr: { flexDirection: "row", paddingVertical: 7, paddingHorizontal: 10 },
  td: { flex: 1, textAlign: "right" },
  tdFirst: { textAlign: "left", flex: 1.1 },
});
