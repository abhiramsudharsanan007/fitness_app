// One-tap logging with no AI and no typing: yesterday's meals copied as a
// whole (when this day doesn't have that meal yet), then favourites, then
// recent meals.
import { Ionicons } from "@/components/ui/Icon";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Button, Card, Notice, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { addDays, dateKey, formatNumber, fromKey, timeNow, todayKey } from "@/lib/date";
import { FoodEntry, MEAL_TYPES, MealType, useStore } from "@/lib/store";
import { mealForNow } from "./meal-time";

const MEAL_NAME: Record<MealType, string> = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snack: "snacks" };

type Option =
  | { kind: "copy"; key: string; meal: MealType; entries: FoodEntry[]; kcal: number; protein: number }
  | { kind: "one"; key: string; m: FoodEntry; fav: boolean };

export function QuickAdd({ date }: { date: string }) {
  const { c } = useTheme();
  const meals = useStore((s) => s.meals);
  const favorites = useStore((s) => s.favorites);
  const addMeal = useStore((s) => s.addMeal);
  const removeMeal = useStore((s) => s.removeMeal);
  const [last, setLast] = useState<{ label: string; before: Set<string> } | null>(null);

  const options = useMemo<Option[]>(() => {
    // Yesterday's meals this day doesn't have yet, one chip per meal.
    const yesterday = dateKey(addDays(fromKey(date), -1));
    const copies: Option[] = MEAL_TYPES.flatMap((type) => {
      if (meals.some((m) => m.date === date && m.meal === type)) return [];
      const entries = meals.filter((m) => m.date === yesterday && m.meal === type);
      if (!entries.length) return [];
      return [
        {
          kind: "copy" as const,
          key: `copy-${type}`,
          meal: type,
          entries,
          kcal: entries.reduce((a, m) => a + m.kcal, 0),
          protein: entries.reduce((a, m) => a + m.protein, 0),
        },
      ];
    });

    // Latest entry per meal name, favourites first, then most recent.
    const latest = new Map<string, FoodEntry>();
    for (const m of [...meals].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))) {
      latest.set(m.name.trim().toLowerCase(), m);
    }
    const all = [...latest.entries()];
    const favs: Option[] = all.filter(([k]) => favorites.includes(k)).map(([k, m]) => ({ kind: "one", key: k, m, fav: true }));
    const recent: Option[] = all
      .filter(([k]) => !favorites.includes(k))
      .reverse()
      .slice(0, 10)
      .map(([k, m]) => ({ kind: "one", key: k, m, fav: false }));
    return [...copies, ...favs, ...recent];
  }, [meals, favorites, date]);

  if (options.length === 0) return null;

  const log = (entries: FoodEntry[], label: string, keepMeal: boolean) => {
    const before = new Set(useStore.getState().meals.map((x) => x.id));
    for (const m of entries) {
      const { id: _id, date: _d, time, ...rest } = m;
      // Copies keep their meal and time; single re-logs count as "now".
      const meal = keepMeal ? m.meal : date === todayKey() ? mealForNow() : m.meal;
      addMeal({ ...rest, meal, date, time: keepMeal ? time : timeNow() });
    }
    setLast({ label, before });
  };

  const undo = () => {
    if (!last) return;
    for (const m of useStore.getState().meals.filter((x) => !last.before.has(x.id))) removeMeal(m.id);
    setLast(null);
  };

  const hasCopies = options.some((o) => o.kind === "copy");
  return (
    <Card>
      <View style={styles.head}>
        <Txt variant="tagline">Quick add</Txt>
        <Txt variant="caption" tone="muted">
          {hasCopies ? "Same as yesterday, favourites and recent meals. One tap logs it." : favorites.length ? "Your favourites and recent meals. One tap logs it again." : "Recent meals. Star one in its breakdown to pin it here."}
        </Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        {options.map((o) => {
          const copy = o.kind === "copy";
          const title = copy ? `Yesterday’s ${MEAL_NAME[o.meal]}` : o.m.name;
          const kcal = copy ? o.kcal : o.m.kcal;
          const protein = copy ? o.protein : o.m.protein;
          const sub = copy ? o.entries.map((e) => e.name).join(", ") : `${formatNumber(kcal)} kcal, ${protein} g protein`;
          return (
            <Pressable
              key={o.key}
              onPress={() => (copy ? log(o.entries, title, true) : log([o.m], o.m.name, false))}
              accessibilityRole="button"
              accessibilityLabel={copy ? `Log ${title} again: ${sub}, ${formatNumber(kcal)} kcal` : `Log ${o.m.name} again, ${o.m.kcal} kcal`}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.chip,
                { backgroundColor: hovered ? c.chip : c.raised, borderColor: c.hairline },
                pressed && { transform: [{ scale: 0.96 }] },
              ]}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {copy && <Ionicons name="copy-outline" size={13} color={DATA.calories} />}
                {!copy && o.fav && <Ionicons name="star" size={13} color={c.primary} />}
                <Txt variant="captionStrong" numberOfLines={1} style={{ maxWidth: 170 }}>
                  {title}
                </Txt>
              </View>
              <Txt variant="footnote" tone="muted" num numberOfLines={1} style={{ maxWidth: 190 }}>
                {copy ? `${formatNumber(kcal)} kcal · ${sub}` : sub}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      {last && (
        <View style={{ marginTop: SPACE.md }}>
          <Notice lines={1} action={<Button label="Undo" variant="plain" size="sm" onPress={undo} />}>
            Added {last.label}
          </Notice>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2, marginBottom: SPACE.md },
  chip: { borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: 14, paddingVertical: 10, gap: 2, minWidth: 150 },
});
