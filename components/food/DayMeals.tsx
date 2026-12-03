// The day's meals, grouped by breakfast, lunch, dinner and snacks. Tapping one
// opens its breakdown.
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Card, EmptyState, Row, SectionTitle, SplitBar, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber } from "@/lib/date";
import { FoodEntry, MEAL_TYPES, useStore } from "@/lib/store";
import { MealDetail } from "./MealDetail";

function MealRow({ x, onPress }: { x: FoodEntry; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${x.name}, ${x.kcal} kcal. Show breakdown`}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.entry,
        { borderTopColor: c.hairline },
        hovered && { backgroundColor: c.canvas },
        pressed && { opacity: 0.6 },
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="bodyStrong">{x.name}</Txt>
        <Txt variant="caption" tone="muted" num numberOfLines={1}>
          {x.time}
          {x.items.length ? `, ${x.items.map((i) => i.name).join(", ")}` : ""}
        </Txt>
        <View style={{ maxWidth: 180, marginTop: 4 }}>
          <SplitBar
            height={4}
            parts={[
              { key: "p", value: x.protein * 4, color: DATA.protein },
              { key: "c", value: x.carbs * 4, color: DATA.carbs },
              { key: "f", value: x.fat * 9, color: DATA.fat },
            ]}
          />
        </View>
      </View>
      <Txt variant="bodyStrong" num>
        {formatNumber(x.kcal)}
      </Txt>
      <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
    </Pressable>
  );
}

export function DayMeals({ date, isToday }: { date: string; isToday: boolean }) {
  const meals = useStore((s) => s.meals);
  const [open, setOpen] = useState<FoodEntry | null>(null);
  const dayMeals = useMemo(() => meals.filter((x) => x.date === date), [meals, date]);
  const dayKcal = dayMeals.reduce((a, x) => a + x.kcal, 0);

  return (
    <Card>
      <SectionTitle title="Meals" detail={dayMeals.length ? `${dayMeals.length} logged ${isToday ? "today" : "this day"}` : undefined} />
      {dayMeals.length === 0 ? (
        <EmptyState
          icon="restaurant-outline"
          title="Nothing logged"
          body={isToday ? "Your meals for today show up here, grouped by breakfast, lunch, dinner and snacks." : "No meals were logged on this day."}
        />
      ) : (
        <View style={{ gap: SPACE.lg }}>
          {MEAL_TYPES.map((type) => {
            const list = dayMeals.filter((x) => x.meal === type);
            if (!list.length) return null;
            const kcal = list.reduce((a, x) => a + x.kcal, 0);
            return (
              <View key={type} style={{ gap: 4 }}>
                <Row justify="space-between" style={{ marginBottom: 2 }}>
                  <Txt variant="captionStrong" tone="muted" style={{ textTransform: "capitalize" }}>
                    {type}
                  </Txt>
                  <Txt variant="captionStrong" tone="muted" num>
                    {formatNumber(kcal)} kcal{dayKcal > 0 ? `, ${Math.round((kcal / dayKcal) * 100)}% of the day` : ""}
                  </Txt>
                </Row>
                {list.map((x) => (
                  <MealRow key={x.id} x={x} onPress={() => setOpen(x)} />
                ))}
              </View>
            );
          })}
        </View>
      )}
      <MealDetail meal={open} onClose={() => setOpen(null)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderRadius: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
