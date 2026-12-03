// One-tap logging shortcuts under the Today hero.
import { router } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import type { QuickKind } from "@/components/health/QuickLog";
import { IconName, Row, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.quick, { backgroundColor: c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.95 }] }]}
    >
      <Ionicons name={icon} size={18} color={c.primary} />
      <Txt variant="caption" tone="primary">
        {label}
      </Txt>
    </Pressable>
  );
}

export function QuickActions({ onLog }: { onLog: (kind: QuickKind) => void }) {
  const addWater = useStore((s) => s.addWater);
  const activeWorkout = useStore((s) => !!s.activeWorkout);
  return (
    <Row gap={8} wrap>
      <QuickAction icon="water-outline" label="Add 250 ml water" onPress={() => addWater(250)} />
      <QuickAction icon="add-circle-outline" label="Log a meal" onPress={() => router.navigate("/food")} />
      <QuickAction icon="barbell-outline" label={activeWorkout ? "Resume workout" : "Start workout"} onPress={() => router.navigate("/train")} />
      <QuickAction icon="footsteps-outline" label="Log steps" onPress={() => onLog("steps")} />
      <QuickAction icon="bicycle-outline" label="Log activity" onPress={() => onLog("active")} />
      <QuickAction icon="moon-outline" label="Log sleep" onPress={() => onLog("sleep")} />
      <QuickAction icon="scale-outline" label="Log weight" onPress={() => onLog("weight")} />
      <QuickAction icon="beaker-outline" label="Other amount of water" onPress={() => onLog("water")} />
    </Row>
  );
}

const styles = StyleSheet.create({
  quick: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 40, borderRadius: RADIUS.pill, borderWidth: 1 },
});
