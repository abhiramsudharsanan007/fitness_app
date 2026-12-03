// The filter at the top of Today: everything, or one area of health. The chosen
// one opens into a labelled pill.
import { Pressable, ScrollView, StyleSheet } from "react-native";

import { IconName, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export type Category = "all" | "activity" | "sleep" | "food" | "body";

const CATS: { value: Category; label: string; icon: IconName; outline: IconName }[] = [
  { value: "all", label: "Everything", icon: "apps", outline: "apps-outline" },
  { value: "activity", label: "Activity", icon: "walk", outline: "walk-outline" },
  { value: "sleep", label: "Sleep", icon: "moon", outline: "moon-outline" },
  { value: "food", label: "Nutrition", icon: "restaurant", outline: "restaurant-outline" },
  { value: "body", label: "Body", icon: "body", outline: "body-outline" },
];

export function Categories({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  const { c } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.bar, { borderColor: c.hairline, backgroundColor: c.frosted }]}
      style={{ flexGrow: 0, alignSelf: "flex-start", maxWidth: "100%" }}
      accessibilityRole="tablist"
    >
      {CATS.map((cat) => {
        const active = cat.value === value;
        return (
          <Pressable
            key={cat.value}
            onPress={() => onChange(cat.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={cat.label}
            style={({ pressed }) => [styles.item, active && { backgroundColor: c.chip, paddingHorizontal: 16 }, pressed && { transform: [{ scale: 0.94 }] }]}
          >
            <Ionicons name={active ? cat.icon : cat.outline} size={20} color={active ? c.ink : c.inkMuted} />
            {active && <Txt variant="captionStrong">{cat.label}</Txt>}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 2, padding: 4, borderRadius: RADIUS.pill, borderWidth: 1 },
  item: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 48, height: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: RADIUS.pill },
});
