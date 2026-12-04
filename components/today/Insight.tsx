// Today's one-line nudge (lib/insight.ts), on a soft gradient card with a
// button for the obvious next step.
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useShallow } from "zustand/react/shallow";

import type { QuickKind } from "@/components/health/QuickLog";
import { GradientFill, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { todayKey } from "@/lib/date";
import { dailyInsight } from "@/lib/insight";
import { useStore } from "@/lib/store";

/** The current hour, refreshed every 10 minutes so the nudge follows the day. */
function useHour() {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const t = setInterval(() => setHour(new Date().getHours()), 10 * 60 * 1000);
    return () => clearInterval(t);
  }, []);
  return hour;
}

export function Insight({ onLog }: { onLog: (kind: QuickKind) => void }) {
  const router = useRouter();
  const hour = useHour();
  const data = useStore(useShallow((s) => ({ meals: s.meals, days: s.days, workouts: s.workouts, weights: s.weights, targets: s.targets, prefs: s.foodPrefs })));
  const insight = useMemo(() => dailyInsight({ today: todayKey(), hour, ...data }), [data, hour]);
  if (!insight) return null;

  const act = insight.action;
  const onPress = () => {
    if (!act) return;
    if (act.log) onLog(act.log);
    else if (act.to) router.navigate(act.to);
  };

  return (
    <View style={styles.card} accessible={!act} accessibilityLabel={`${insight.title}. ${insight.body}`}>
      <GradientFill />
      {/* A low sun in the corner, like the logo. */}
      <View style={styles.sun} />
      <View style={styles.row}>
        <View style={styles.icon}>
          <Ionicons name={insight.icon} size={18} color="#ffffff" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong" color="#ffffff">
            {insight.title}
          </Txt>
          <Txt variant="caption" color="rgba(255,255,255,0.85)">
            {insight.body}
          </Txt>
        </View>
      </View>
      {act && (
        <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && { transform: [{ scale: 0.96 }] }]}>
          <Txt variant="captionStrong" color="#2a1f6b">
            {act.label}
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.xl, padding: 18, gap: SPACE.sm, overflow: "hidden" },
  sun: { position: "absolute", top: -70, right: -50, width: 190, height: 190, borderRadius: 95, backgroundColor: "rgba(255,201,160,0.16)" },
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  button: { alignSelf: "flex-start", marginLeft: 46, backgroundColor: "#ffffff", borderRadius: RADIUS.pill, paddingHorizontal: 16, paddingVertical: 8 },
});
