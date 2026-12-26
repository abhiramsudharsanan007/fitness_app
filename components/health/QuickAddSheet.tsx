// Quick add: every kind of entry in one grid, reachable from the round "+"
// button on any tab.
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { IconBadge, IconName, Sheet, Txt } from "@/components/ui";
import { DATA } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";
import type { QuickKind } from "./QuickLog";

type Item = { label: string; icon: IconName; color: string; run: "food" | "snap" | "workout" | QuickKind | "water250" };

const ITEMS: Item[] = [
  { label: "Check-in", icon: "sunny", color: DATA.sleep, run: "checkin" },
  { label: "Food", icon: "restaurant", color: DATA.calories, run: "food" },
  { label: "Snap a meal", icon: "camera", color: DATA.calories, run: "snap" },
  { label: "Workout", icon: "barbell", color: DATA.training, run: "workout" },
  { label: "Glass of water", icon: "water", color: DATA.water, run: "water250" },
  { label: "Other water", icon: "beaker", color: DATA.water, run: "water" },
  { label: "Weight", icon: "scale", color: DATA.weight, run: "weight" },
  { label: "Sleep", icon: "moon", color: DATA.sleep, run: "sleep" },
  { label: "Steps", icon: "footsteps", color: DATA.steps, run: "steps" },
  { label: "Activity", icon: "bicycle", color: DATA.training, run: "active" },
];

export function QuickAddSheet({ visible, onClose, onLog }: { visible: boolean; onClose: () => void; onLog: (k: QuickKind) => void }) {
  const { c } = useTheme();
  const addWater = useStore((s) => s.addWater);
  const workoutLive = useStore((s) => !!s.activeWorkout);

  const run = (item: Item) => {
    onClose();
    if (item.run === "food") router.navigate("/food");
    else if (item.run === "snap") router.navigate({ pathname: "/food", params: { snap: "1" } });
    else if (item.run === "workout") router.navigate("/train");
    else if (item.run === "water250") addWater(250);
    else onLog(item.run);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Quick add">
      <View style={styles.grid}>
        {ITEMS.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => run(item)}
            accessibilityRole="button"
            accessibilityLabel={item.run === "water250" ? "Add a 250 ml glass of water" : item.run === "snap" ? "Snap a meal" : `Log ${item.label.toLowerCase()}`}
            style={({ pressed }) => [styles.item, { backgroundColor: c.raised, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.96 }] }]}
          >
            <IconBadge icon={item.icon} color={item.color} tinted size={40} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong" numberOfLines={1}>
                {item.label === "Workout" && workoutLive ? "Resume workout" : item.label}
              </Txt>
              {item.run === "water250" || item.run === "checkin" ? (
                <Txt variant="footnote" tone="muted">
                  {item.run === "checkin" ? "Sleep, mood, weight, water" : "250 ml, added at once"}
                </Txt>
              ) : null}
            </View>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  item: { flexBasis: "47%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, minHeight: 64, borderRadius: 20, borderWidth: 1 },
});
