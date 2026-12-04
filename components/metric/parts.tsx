// Pieces of the metric detail page: the headline number, highlights and the
// list of every logged value.
import { Pressable, StyleSheet, View } from "react-native";

import { Card, Divided, IconButton, Row, SectionTitle, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { readableOnLight, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, relativeDay } from "@/lib/date";
import { MetricEntry, MetricInfo, MetricStats } from "@/lib/metrics";

export const fmt = (info: MetricInfo, v: number) => formatNumber(v, info.digits);

/** "Average per day / 8,240 steps / 28 Nov – 4 Dec 2026 / Up 6%…" */
export function Headline({ info, stats, range, compare, color }: { info: MetricInfo; stats: MetricStats; range: string; compare: string; color: string }) {
  const label = info.average ? `Average ${info.average}` : "Latest";
  const { scheme } = useTheme();
  const tint = scheme === "dark" ? color : readableOnLight(color);
  return (
    <View style={{ gap: 2 }}>
      <Txt variant="captionStrong" tone="muted">
        {label}
      </Txt>
      <Row gap={6} align="baseline">
        <Txt variant="display" num color={stats.value === null ? undefined : tint}>
          {stats.value === null ? "–" : fmt(info, stats.value)}
        </Txt>
        <Txt variant="lead" tone="muted">
          {info.unit}
        </Txt>
      </Row>
      <Txt variant="caption" tone="muted">
        {range}
        {compare ? `. ${compare}` : ""}
      </Txt>
    </View>
  );
}

export function Highlights({ info, stats, days, goal, hit }: { info: MetricInfo; stats: MetricStats; days: number; goal?: number; hit: number }) {
  if (!stats.logged) return null;
  const cells: [string, string][] = [
    ["Days logged", `${stats.logged} of ${days}`],
    [info.average ? "Highest" : "Heaviest", `${fmt(info, stats.max!)} ${info.unit}`],
    [info.average ? "Lowest" : "Lightest", `${fmt(info, stats.min!)} ${info.unit}`],
  ];
  if (goal && info.average) cells.push(["Goal reached", `${hit} ${hit === 1 ? "day" : "days"}`]);
  return (
    <Card>
      <SectionTitle title="Highlights" />
      <View style={styles.grid}>
        {cells.map(([label, value]) => (
          <View key={label} style={styles.cell}>
            <Txt variant="caption" tone="muted">
              {label}
            </Txt>
            <Txt variant="bodyStrong" num>
              {value}
            </Txt>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function EntryList({
  info,
  entries,
  onEdit,
  onDelete,
}: {
  info: MetricInfo;
  entries: MetricEntry[];
  onEdit: (date: string) => void;
  onDelete: (date: string) => void;
}) {
  const { c } = useTheme();
  return (
    <Card>
      <SectionTitle title="All data" detail={entries.length ? "Tap a day to correct it" : `No ${info.title.toLowerCase()} logged yet`} />
      <Divided>
        {entries.map((e) => (
          <Row key={e.date} gap={8} style={styles.entry}>
            <Pressable
              disabled={e.fromWorkout}
              onPress={() => onEdit(e.date)}
              accessibilityRole="button"
              accessibilityLabel={`${relativeDay(e.date)}, ${fmt(info, e.value)} ${info.unit}. Edit`}
              style={({ pressed }) => [{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }, pressed && { opacity: 0.6 }]}
            >
              <View style={{ flex: 1 }}>
                <Txt variant="body">{relativeDay(e.date)}</Txt>
                {e.source || e.fromWorkout ? (
                  <Txt variant="footnote" tone="muted">
                    {e.fromWorkout ? "From your workouts" : `From ${e.source}`}
                  </Txt>
                ) : null}
              </View>
              <Txt variant="bodyStrong" num>
                {fmt(info, e.value)}
                <Txt variant="caption" tone="muted">
                  {" "}
                  {info.unit}
                </Txt>
              </Txt>
              {!e.fromWorkout && <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} />}
            </Pressable>
            {!e.fromWorkout && <IconButton icon="trash-outline" label={`Delete ${relativeDay(e.date)}`} size={36} onPress={() => onDelete(e.date)} />}
          </Row>
        ))}
      </Divided>
    </Card>
  );
}

export function About({ info }: { info: MetricInfo }) {
  return (
    <Card>
      <SectionTitle title={`About ${info.title.toLowerCase()}`} />
      <Txt variant="body" tone="muted" style={{ marginTop: -SPACE.xs }}>
        {info.about}
      </Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: SPACE.md },
  cell: { flexBasis: "50%", gap: 2 },
  entry: { paddingVertical: 6 },
});
