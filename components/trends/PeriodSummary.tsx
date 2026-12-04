// The period in one sentence and four headline counts, on the brand gradient.
import { StyleSheet, View } from "react-native";

import { Dot, GradientFill, Row, Txt } from "@/components/ui";
import { RADIUS, RING, SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import type { Trends } from "./useTrends";

export function PeriodSummary({ t }: { t: Trends }) {
  const { isWide } = useLayout();
  const { now, range } = t;
  const sentence =
    now.loggedDays === 0
      ? "Nothing logged in this period yet. Log meals, steps or a workout and your trends build up here."
      : `You logged ${now.loggedDays} of ${range} days, trained ${now.workouts} ${now.workouts === 1 ? "time" : "times"} and ${
          now.perfectDays === 0 ? "haven't closed all three rings on a day yet" : `closed all three rings on ${now.perfectDays} ${now.perfectDays === 1 ? "day" : "days"}`
        }.`;
  const stats = [
    { label: "Days logged", value: `${now.loggedDays}/${range}`, color: "#ffc9a0" },
    { label: "All rings closed", value: String(now.perfectDays), color: RING.move },
    { label: "On calorie target", value: `${now.daysOnKcalTarget}/${now.foodDays || 0}`, color: RING.fuel },
    { label: "Active days", value: String(now.activeDays), color: RING.exercise },
  ];
  return (
    <View style={styles.tile}>
      <GradientFill />
      {/* A low sun in the corner, as in the logo. */}
      <View style={styles.sun} />
      <Txt variant="captionStrong" color="rgba(255,255,255,0.78)">
        Your {t.period}
      </Txt>
      <Txt variant={isWide ? "title" : "tagline"} color="#ffffff" style={{ maxWidth: 640 }}>
        {sentence}
      </Txt>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={{ minWidth: 120, flexGrow: 1, flexBasis: isWide ? 120 : "40%" }}>
            <Txt variant="metric" color="#ffffff" num>
              {s.value}
            </Txt>
            <Row gap={6}>
              <Dot color={s.color} />
              <Txt variant="caption" color="rgba(255,255,255,0.78)">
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
  tile: { borderRadius: RADIUS.xl, padding: SPACE.md + 4, gap: SPACE.md, overflow: "hidden" },
  sun: { position: "absolute", top: -90, right: -60, width: 240, height: 240, borderRadius: 120, backgroundColor: "rgba(255,201,160,0.14)" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.lg, marginTop: SPACE.sm },
});
