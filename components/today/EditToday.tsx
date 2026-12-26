// Edit Today: show, hide and reorder the tiles. Changes apply as you make
// them; "Reset" goes back to the default layout.
import { Pressable, StyleSheet, Switch, View } from "react-native";

import { Button, Sheet, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";
import { TILE_META, TileKey, moveTile } from "@/lib/today-layout";

export function EditToday({ visible, onClose, tiles }: { visible: boolean; onClose: () => void; tiles: { key: TileKey; shown: boolean }[] }) {
  const { c } = useTheme();
  const setSettings = useStore((s) => s.setSettings);
  if (!visible) return null;

  const keys = tiles.map((t) => t.key);
  const hidden = tiles.filter((t) => !t.shown).map((t) => t.key);
  const save = (order: TileKey[], hide: TileKey[]) => setSettings({ tiles: { order, hidden: hide, v: 2 } });
  const label = (k: TileKey) => TILE_META.find((t) => t.key === k)!.label;

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Edit Today"
      footer={
        <View style={{ flexDirection: "row", gap: SPACE.sm }}>
          <View style={{ flex: 1 }}>
            <Button label="Reset" variant="secondary" full onPress={() => setSettings({ tiles: undefined })} />
          </View>
          <View style={{ flex: 2 }}>
            <Button label="Done" full onPress={onClose} />
          </View>
        </View>
      }
    >
      <Txt variant="caption" tone="muted">
        Switch tiles on or off and move them with the arrows. Food, water, sleep, steps and medicines already show elsewhere on Today.
      </Txt>
      <View style={[styles.list, { backgroundColor: c.raised }]}>
        {tiles.map((t, i) => (
          <View key={t.key} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }]}>
            <Switch
              value={t.shown}
              accessibilityLabel={`Show ${label(t.key)}`}
              trackColor={{ true: c.primary, false: c.track }}
              thumbColor="#ffffff"
              {...({ activeThumbColor: "#ffffff" } as object)}
              onValueChange={(on) => save(keys, on ? hidden.filter((k) => k !== t.key) : [...hidden, t.key])}
            />
            <Txt variant="body" tone={t.shown ? "ink" : "muted"} style={{ flex: 1 }}>
              {label(t.key)}
            </Txt>
            {([-1, 1] as const).map((by) => {
              const off = (by === -1 && i === 0) || (by === 1 && i === tiles.length - 1);
              return (
                <Pressable
                  key={by}
                  disabled={off}
                  onPress={() => save(moveTile(keys, t.key, by), hidden)}
                  accessibilityRole="button"
                  accessibilityLabel={`Move ${label(t.key)} ${by === -1 ? "up" : "down"}`}
                  hitSlop={6}
                  style={({ pressed }) => [styles.arrow, { backgroundColor: pressed ? c.chip : "transparent", opacity: off ? 0.25 : 1 }]}
                >
                  <Ionicons name={by === -1 ? "chevron-up" : "chevron-down"} size={18} color={c.inkMuted} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: RADIUS.lg, paddingHorizontal: SPACE.md },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  arrow: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
