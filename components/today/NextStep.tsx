// After finishing something (a workout, a meal): how far the day is and the
// next open thing, so one task leads into the next.
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { ON_SUN, RADIUS, SUN } from "@/constants/theme";
import { useChecklists } from "@/hooks/use-checklist";
import { useTheme } from "@/hooks/use-theme";
import { dayScore, nextItem } from "@/lib/checklist";
import { todayKey } from "@/lib/date";

export function NextStep({ skip }: { /** The kind of thing just done. */ skip?: string }) {
  const { c } = useTheme();
  const [items] = useChecklists([todayKey()]);
  const { done, total } = dayScore(items);
  if (!total) return null;
  const next = nextItem(items.filter((i) => i.kind !== skip));
  const title = next ? `Next: ${next.label}` : done === total ? "Zenith. The whole day is done." : "Back to Today";
  const go = () => router.navigate(next?.kind === "training" ? "/train" : next?.kind === "protein" ? "/food" : "/");
  return (
    <Pressable onPress={go} accessibilityRole="button" accessibilityLabel={`${title}. ${done} of ${total} done today`} style={({ pressed }) => [styles.row, { backgroundColor: c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <View style={styles.sun}>
        <Ionicons name={next ? "arrow-up" : "sunny"} size={17} color={ON_SUN} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong" numberOfLines={1}>{title}</Txt>
        <Txt variant="caption" tone="muted" num>{done} of {total} done today{next?.detail ? `. ${next.detail}` : ""}</Txt>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: RADIUS.lg, borderWidth: 1, padding: 14 },
  sun: { width: 34, height: 34, borderRadius: 17, backgroundColor: SUN, alignItems: "center", justifyContent: "center" },
});
