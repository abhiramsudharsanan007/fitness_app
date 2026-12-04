// "How are you feeling?" One tap a day on a five-step scale, with the last
// week as dots so patterns show (sleep, training and food all move mood).
// A plain card, not a TapCard: it holds its own buttons. Sits on a still
// dusk scene like the other Today tiles, with white text.
import { Pressable, StyleSheet, View } from "react-native";

import { Card, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { addDays, dateKey, fromKey, todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";
import { ART_BG, MoodArt } from "./TileArt";

export const MOODS = [
  { value: 1, face: "😣", label: "Rough", color: "#ee7a7f" },
  { value: 2, face: "🙁", label: "Low", color: "#f49a6c" },
  { value: 3, face: "😐", label: "Okay", color: "#cfa283" },
  { value: 4, face: "🙂", label: "Good", color: "#7ea4f7" },
  { value: 5, face: "😄", label: "Great", color: "#5cc6ae" },
] as const;

export function MoodTile() {
  const today = todayKey();
  const mood = useStore((s) => s.days[today]?.mood);
  const week = useStore((s) => Array.from({ length: 7 }, (_, i) => s.days[dateKey(addDays(fromKey(today), i - 6))]?.mood ?? 0).join(","));
  const updateDay = useStore((s) => s.updateDay);
  const picked = MOODS.find((m) => m.value === mood);

  return (
    <Card style={[styles.card, { backgroundColor: ART_BG.mood }]}>
      <MoodArt />
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Txt variant="body" color="#ffffff">
            Mood
          </Txt>
          <Txt variant="caption" color="rgba(255,255,255,0.85)">
            {picked ? `Feeling ${picked.label.toLowerCase()} today` : "How are you feeling today?"}
          </Txt>
        </View>
        {/* Last 7 days, today on the right. */}
        <View style={styles.dots} accessible accessibilityRole="image" accessibilityLabel="Mood over the last 7 days">
          {week.split(",").map((v, i) => {
            const m = MOODS.find((x) => x.value === Number(v));
            return <View key={i} style={[styles.dot, { backgroundColor: m ? m.color : "rgba(255,255,255,0.25)" }]} />;
          })}
        </View>
      </View>
      <View style={styles.faces} accessibilityRole="radiogroup">
        {MOODS.map((m) => {
          const on = m.value === mood;
          return (
            <Pressable
              key={m.value}
              onPress={() => updateDay(today, { mood: on ? undefined : m.value })}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }} aria-checked={on}
              accessibilityLabel={m.label}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.face,
                { backgroundColor: on ? "rgba(255,255,255,0.18)" : hovered ? "rgba(255,255,255,0.1)" : "transparent", borderColor: on ? m.color : "transparent" },
                pressed && { transform: [{ scale: 0.92 }] },
              ]}
            >
              <Txt style={{ fontSize: 26, lineHeight: 32 }}>{m.face}</Txt>
              <Txt variant="footnote" color={on ? "#ffffff" : "rgba(255,255,255,0.8)"}>
                {m.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.xl, flexGrow: 1, borderWidth: 0, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "flex-start", gap: SPACE.sm, marginBottom: SPACE.sm },
  dots: { flexDirection: "row", gap: 4, paddingTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  faces: { flexDirection: "row", justifyContent: "space-between", gap: 4 },
  face: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1.5 },
});
