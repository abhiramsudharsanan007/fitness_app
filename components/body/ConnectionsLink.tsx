// Entry to Connections from Progress → Body (on phones it isn't in the tab bar).
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { IconBadge, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

export function ConnectionsLink() {
  const { c } = useTheme();
  const lastImport = useStore((s) => s.lastImport);
  return (
    <Pressable
      onPress={() => router.navigate("/connections")}
      accessibilityRole="button"
      accessibilityLabel="Open Connections"
      style={({ pressed }) => [styles.row, { backgroundColor: c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <IconBadge icon="git-network-outline" color={c.primary} size={40} />
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong">Connections</Txt>
        <Txt variant="caption" tone="muted" numberOfLines={1}>
          {lastImport ? `${lastImport.source} imported, food databases and AI active` : "Samsung Health, Apple Health, food databases, backups"}
        </Txt>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
});
