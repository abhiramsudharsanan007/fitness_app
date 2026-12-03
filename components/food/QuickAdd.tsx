// One-tap re-logging of favourite and recent meals. No AI, no typing.
import { Ionicons } from "@/components/ui/Icon";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Button, Card, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, timeNow, todayKey } from "@/lib/date";
import { FoodEntry, useStore } from "@/lib/store";
import { mealForNow } from "./MealComposer";

export function QuickAdd({ date }: { date: string }) {
  const { c } = useTheme();
  const meals = useStore((s) => s.meals);
  const favorites = useStore((s) => s.favorites);
  const addMeal = useStore((s) => s.addMeal);
  const removeMeal = useStore((s) => s.removeMeal);
  const [last, setLast] = useState<{ name: string; before: Set<string> } | null>(null);

  // Latest entry per meal name, favourites first, then most recent.
  const options = useMemo(() => {
    const latest = new Map<string, FoodEntry>();
    for (const m of [...meals].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))) {
      latest.set(m.name.trim().toLowerCase(), m);
    }
    const all = [...latest.entries()];
    const favs = all.filter(([k]) => favorites.includes(k)).map(([, m]) => ({ m, fav: true }));
    const recent = all
      .filter(([k]) => !favorites.includes(k))
      .reverse()
      .slice(0, 10)
      .map(([, m]) => ({ m, fav: false }));
    return [...favs, ...recent];
  }, [meals, favorites]);

  if (options.length === 0) return null;

  const add = (m: FoodEntry) => {
    const { id: _id, date: _d, time: _t, ...rest } = m;
    const before = new Set(useStore.getState().meals.map((x) => x.id));
    addMeal({ ...rest, date, time: timeNow(), meal: date === todayKey() ? mealForNow() : m.meal });
    setLast({ name: m.name, before });
  };

  const undo = () => {
    if (!last) return;
    const added = useStore.getState().meals.find((x) => !last.before.has(x.id));
    if (added) removeMeal(added.id);
    setLast(null);
  };

  return (
    <Card>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Txt variant="tagline">Quick add</Txt>
          <Txt variant="caption" tone="muted">
            {favorites.length ? "Your favourites and recent meals. One tap logs it again." : "Recent meals. Star one in its breakdown to pin it here."}
          </Txt>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        {options.map(({ m, fav }) => (
          <Pressable
            key={m.id}
            onPress={() => add(m)}
            accessibilityRole="button"
            accessibilityLabel={`Log ${m.name} again, ${m.kcal} kcal`}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: c.canvas, borderColor: fav ? c.primary : c.hairline },
              pressed && { transform: [{ scale: 0.95 }] },
            ]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {fav && <Ionicons name="star" size={13} color={c.primary} />}
              <Txt variant="captionStrong" numberOfLines={1} style={{ maxWidth: 160 }}>
                {m.name}
              </Txt>
            </View>
            <Txt variant="footnote" tone="muted" num>
              {formatNumber(m.kcal)} kcal, {m.protein} g protein
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
      {last && (
        <View style={[styles.toast, { backgroundColor: c.canvas }]}>
          <Ionicons name="checkmark-circle" size={18} color={c.success} />
          <Txt variant="caption" style={{ flex: 1 }} numberOfLines={1}>
            Added {last.name}
          </Txt>
          <Button label="Undo" variant="plain" size="sm" onPress={undo} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", marginBottom: SPACE.md },
  chip: { borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: 14, paddingVertical: 10, gap: 2, minWidth: 140 },
  toast: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 10, borderRadius: RADIUS.md, marginTop: SPACE.md },
});
