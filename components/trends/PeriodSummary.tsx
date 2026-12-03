// The dark tile: the period in one sentence, and four headline counts.
import { StyleSheet, View } from "react-native";

import { Dot, Row, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import type { Trends } from "./useTrends";

export function PeriodSummary({ t }: { t: Trends }) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const { now, range } = t;
  const sentence =
    now.loggedDays === 0
      ? "Nothing logged in this period yet. Log meals, steps or a workout and your trends build up here."
      : `You logged ${now.loggedDays} of ${range} days, trained ${now.workouts} ${now.workouts === 1 ? "time" : "times"} and ${
          now.perfectDays === 0 ? "haven't closed all three rings on a day yet" : `closed all three rings on ${now.perfectDays} ${now.perfectDays === 1 ? "day" : "days"}`
        }.`;
  const stats = [
    { label: "Days logged", value: `${now.loggedDays}/${range}`, color: DATA.calories },
    { label: "All rings closed", value: String(now.perfectDays), color: DATA.steps },
    { label: "On calorie target", value: `${now.daysOnKcalTarget}/${now.foodDays || 0}`, color: DATA.calories },
    { label: "Active days", value: String(now.activeDays), color: DATA.training },
  ];
  return (
    <View style={[styles.tile, { backgroundColor: c.tile }]}>
      <Txt variant="captionStrong" tone="onTileMuted">
        Your {t.period}
      </Txt>
      <Txt variant={isWide ? "title" : "tagline"} tone="onTile" style={{ maxWidth: 640 }}>
        {sentence}
      </Txt>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={{ minWidth: 120, flexGrow: 1, flexBasis: isWide ? 120 : "40%" }}>
            <Txt variant="metric" tone="onTile" num>
              {s.value}
            </Txt>
            <Row gap={6}>
              <Dot color={s.color} />
              <Txt variant="caption" tone="onTileMuted">
                {s.label}
              </Txt>
            </Row>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: RADIUS.xl, padding: SPACE.md + 4, gap: SPACE.md },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.lg, marginTop: SPACE.sm },
});
