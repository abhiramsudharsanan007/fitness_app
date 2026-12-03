// Eat: the day's food. The pieces live in components/food.
import { useState } from "react";
import { View } from "react-native";

import { DayMeals } from "@/components/food/DayMeals";
import { DayTotals } from "@/components/food/DayTotals";
import { ManualEntrySheet } from "@/components/food/ManualEntrySheet";
import { MealComposer } from "@/components/food/MealComposer";
import { MealIdeas } from "@/components/food/MealIdeas";
import { QuickAdd } from "@/components/food/QuickAdd";
import { Cell, Grid, IconButton, Row, Screen } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { addDays, dateKey, fromKey, relativeDay, todayKey } from "@/lib/date";

export default function Eat() {
  const [date, setDate] = useState(todayKey());
  const [manual, setManual] = useState(false);
  const isToday = date === todayKey();

  const shiftDay = (delta: number) => setDate(dateKey(addDays(fromKey(date), delta)));

  return (
    <Screen
      title="Eat"
      subtitle={relativeDay(date)}
      action={
        <Row gap={8}>
          <IconButton icon="chevron-back" label="Previous day" size={36} onPress={() => shiftDay(-1)} />
          {!isToday && <IconButton icon="chevron-forward" label="Next day" size={36} onPress={() => shiftDay(1)} />}
        </Row>
      }
    >
      <Grid>
        <Cell>
          <View style={{ gap: SPACE.stack }}>
            <DayTotals date={date} />
            <MealComposer date={date} isToday={isToday} onManual={() => setManual(true)} />
          </View>
        </Cell>
        {/* Meals, then ideas and quick add: keeps the two columns about even on desktop. */}
        <Cell>
          <View style={{ gap: SPACE.stack }}>
            <DayMeals date={date} isToday={isToday} />
            {isToday && <MealIdeas date={date} />}
            <QuickAdd date={date} />
          </View>
        </Cell>
      </Grid>
      <ManualEntrySheet date={date} visible={manual} onClose={() => setManual(false)} />
    </Screen>
  );
}
