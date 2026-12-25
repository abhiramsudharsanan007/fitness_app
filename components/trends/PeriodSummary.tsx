// The period in one sentence and four headline counts, on the brand gradient,
// with a Share button: on the web a picture of this card (lib/share-card.ts),
// shared or downloaded; in the phone apps the share sheet with the text.
import { useState } from "react";
import { Platform, Pressable, Share, StyleSheet, View } from "react-native";

import { Dot, GradientFill, Row, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { APP_NAME } from "@/constants/brand";
import { RADIUS, RING, SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { shareCard } from "@/lib/share-card";
import type { Trends } from "./useTrends";

export function PeriodSummary({ t }: { t: Trends }) {
  const { isWide } = useLayout();
  const { now, range } = t;
  const [saved, setSaved] = useState(false);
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
  const share = async () => {
    const text = `My ${t.period} on ${APP_NAME}: ${now.loggedDays} of ${range} days logged, ${now.workouts} ${now.workouts === 1 ? "workout" : "workouts"}, all rings closed on ${now.perfectDays} ${now.perfectDays === 1 ? "day" : "days"}, ${now.activeDays} active ${now.activeDays === 1 ? "day" : "days"}.`;
    try {
      if (Platform.OS !== "web") {
        await Share.share({ message: text });
        return;
      }
      if ((await shareCard(`My ${t.period}`, sentence.replace(/^You /, "I "), stats, text)) === "downloaded") {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } catch {
      // Closing the share sheet lands here; nothing to do.
    }
  };
  return (
    <View style={styles.tile}>
      <GradientFill tone="sky" />
      {/* A low sun in the corner, as in the logo. */}
      <View style={styles.sun} />
      <Row gap={8}>
        <Txt variant="captionStrong" color="rgba(255,255,255,0.78)" style={{ flex: 1 }}>
          Your {t.period}
        </Txt>
        {now.loggedDays > 0 && (
          <Pressable
            onPress={share}
            accessibilityRole="button"
            accessibilityLabel={saved ? "Picture saved" : `Share your ${t.period}`}
            hitSlop={8}
            style={({ pressed }) => [styles.share, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name={saved ? "checkmark" : "share-outline"} size={15} color="#ffffff" />
            <Txt variant="footnote" color="#ffffff" accessibilityLiveRegion="polite">
              {saved ? "Saved" : "Share"}
            </Txt>
          </Pressable>
        )}
      </Row>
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
  share: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.16)" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.lg, marginTop: SPACE.sm },
});
