// Eat: the day's food. The pieces live in components/food.
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { NextStep } from "@/components/today/NextStep";
import { DayMeals } from "@/components/food/DayMeals";
import { DayTotals } from "@/components/food/DayTotals";
import { ManualEntrySheet } from "@/components/food/ManualEntrySheet";
import { MealComposer } from "@/components/food/MealComposer";
import { MealIdeas } from "@/components/food/MealIdeas";
import { QuickAdd } from "@/components/food/QuickAdd";
import { Button, Card, Cell, Grid, IconButton, Row, Screen, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { addDays, dateKey, fromKey, relativeDay, todayKey } from "@/lib/date";
import { hasNutritionTargets } from "@/lib/health";
import { weekDates } from "@/lib/plan";
import { useStore } from "@/lib/store";

export default function Eat() {
  const [date, setDate] = useState(todayKey());
  const [manual, setManual] = useState(false);
  // Quick add's "Snap a meal" opens the camera on arrival.
  const { snap, date: wanted } = useLocalSearchParams<{ snap?: string; date?: string }>();
  // Today's week strip opens a past day.
  useEffect(() => {
    if (!wanted) return;
    if (/^\d{4}-\d{2}-\d{2}$/.test(wanted) && wanted <= todayKey()) setDate(wanted);
    router.setParams({ date: undefined });
  }, [wanted]);
  const { c } = useTheme();
  const isToday = date === todayKey();
  const today = todayKey();
  const coaching = useStore((s) => hasNutritionTargets(s.profile));
  const ate = useStore((s) => s.meals.some((m) => m.date === date));

  const shiftDay = (delta: number) => setDate(dateKey(addDays(fromKey(date), delta)));

  return (
    <Screen
      title="Eat"
      subtitle="Food diary"
    >
      <View style={{ gap: SPACE.stack }}>
        <Card style={{ gap: SPACE.xs }}>
          <Row gap={SPACE.xs}>
            <IconButton icon="chevron-back" label="Previous day" onPress={() => shiftDay(-1)} />
            <Txt variant="bodyStrong" style={{ flex: 1 }} center accessibilityLiveRegion="polite">{relativeDay(date)}</Txt>
            {!isToday && <IconButton icon="chevron-forward" label="Next day" onPress={() => shiftDay(1)} />}
          </Row>
          <View style={styles.days} accessibilityRole="tablist" accessibilityLabel="Food diary dates">
            {weekDates(date).map((key) => {
              const day = fromKey(key);
              const selected = key === date;
              const future = key > today;
              return (
                <Pressable key={key} accessibilityRole="tab" accessibilityLabel={day.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
                  aria-selected={selected} accessibilityState={{ selected, disabled: future }} disabled={future} onPress={() => setDate(key)}
                  style={[styles.day, { backgroundColor: selected ? c.primary : c.raised }, future && { opacity: 0.45 }]}>
                  <Txt variant="footnote" color={selected ? c.onPrimary : c.inkMuted}>{day.toLocaleDateString(undefined, { weekday: "narrow" })}</Txt>
                  <Txt variant="captionStrong" num color={selected ? c.onPrimary : c.ink}>{day.getDate()}</Txt>
                </Pressable>
              );
            })}
          </View>
          {!isToday && <Button label="Back to today" size="sm" variant="plain" onPress={() => setDate(today)} style={{ alignSelf: "center" }} />}
        </Card>
      {/* Where the day stands and one-tap logging first; typing, photos and scanning after. */}
      <Grid>
        <Cell>
          <View style={{ gap: SPACE.stack }}>
            <DayTotals date={date} />
            <QuickAdd date={date} />
            <MealComposer date={date} isToday={isToday} onManual={() => setManual(true)} snap={snap === "1"} onSnapOpened={() => router.setParams({ snap: undefined })} />
          </View>
        </Cell>
        <Cell>
          <View style={{ gap: SPACE.stack }}>
            <DayMeals date={date} isToday={isToday} />
            {isToday && ate && <NextStep skip="protein" />}
            {isToday && coaching && <MealIdeas date={date} />}
          </View>
        </Cell>
      </Grid>
      </View>
      <ManualEntrySheet date={date} visible={manual} onClose={() => setManual(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: "row", gap: SPACE.xxs },
  day: { flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: RADIUS.md },
});
