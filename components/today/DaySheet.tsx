// A past day from the week strip: what was eaten and the day's checklist.
// Habits and medicines can still be ticked, for when you forgot to.
import { Href, router } from "expo-router";
import { useMemo } from "react";

import { Button, Sheet, Txt } from "@/components/ui";
import { useChecklists } from "@/hooks/use-checklist";
import { formatNumber, fromKey } from "@/lib/date";
import { hasNutritionTargets } from "@/lib/health";
import { dayTotals, useStore } from "@/lib/store";
import { CheckRow } from "./Checklist";

export function DaySheet({ date, onClose }: { date: string; onClose: () => void }) {
  const [items] = useChecklists([date]);
  const meals = useStore((s) => s.meals);
  const goal = useStore((s) => s.targets.kcal);
  const nutrition = useStore((s) => hasNutritionTargets(s.profile));
  const eaten = useMemo(() => dayTotals(meals.filter((m) => m.date === date)).kcal, [meals, date]);

  return (
    <Sheet
      visible
      onClose={onClose}
      title={fromKey(date).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
      footer={
        <Button
          label="Open the food diary"
          variant="secondary"
          full
          onPress={() => {
            onClose();
            router.navigate(`/food?date=${date}` as Href);
          }}
        />
      }
    >
      {nutrition && (
        <Txt tone="muted" num>
          {eaten ? `${formatNumber(eaten)} of ${formatNumber(goal)} kcal eaten` : "No meals logged"}
        </Txt>
      )}
      {items.length ? items.map((i) => <CheckRow key={i.key} item={i} date={date} />) : <Txt tone="muted">Nothing was on the checklist that day.</Txt>}
    </Sheet>
  );
}
