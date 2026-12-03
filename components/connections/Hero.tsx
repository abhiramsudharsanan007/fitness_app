// The dark tile at the top of Connections.
import { StyleSheet, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { IconName, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

const ICONS: { icon: IconName; color: string }[] = [
  { icon: "fitness", color: DATA.steps },
  { icon: "heart", color: DATA.training },
  { icon: "barcode", color: DATA.calories },
  { icon: "sparkles", color: DATA.sleep },
  { icon: "logo-android", color: DATA.water },
];

export function ConnectionsHero({ active }: { active: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.hero, { backgroundColor: c.tile }]}>
      <View style={styles.icons}>
        {ICONS.map((x, i) => (
          <View key={x.icon} style={[styles.icon, { backgroundColor: `${x.color}26`, marginLeft: i ? -10 : 0, borderColor: c.tile }]}>
            <Ionicons name={x.icon} size={20} color={x.color} />
          </View>
        ))}
      </View>
      <Txt variant="title" tone="onTile" style={{ maxWidth: 560 }}>
        Your data, from wherever it lives.
      </Txt>
      <Txt variant="body" tone="onTileMuted" style={{ maxWidth: 560 }}>
        Bring in steps, sleep and weight from Samsung Health or Apple Health, look up foods in open nutrition databases, and let AI turn photos into nutrition. All free, all under
        your control.
      </Txt>
      <Txt variant="captionStrong" tone="onTile" num>
        {active} active
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: RADIUS.xl, padding: SPACE.lg, gap: SPACE.sm },
  icons: { flexDirection: "row", marginBottom: SPACE.sm },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 3 },
});
