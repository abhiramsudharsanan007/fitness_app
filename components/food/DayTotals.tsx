// Eat's top card: calories eaten against the target, and macros.
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Card, Meter, Row, Stat, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { formatNumber } from "@/lib/date";
import { hasNutritionTargets } from "@/lib/health";
import { dayTotals, useStore } from "@/lib/store";

function Macro({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  return (
    <View style={{ flex: 1, minWidth: 84, gap: 6 }}>
      <Stat value={formatNumber(value)} unit={`/ ${formatNumber(target)} g`} label={label} color={color} size="metricSm" />
      <Meter value={value} max={target} color={color} height={6} />
    </View>
  );
}

export function DayTotals({ date }: { date: string }) {
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const hasTargets = useStore((s) => hasNutritionTargets(s.profile));
  const totals = useMemo(() => dayTotals(meals.filter((x) => x.date === date)), [meals, date]);
  if (!hasTargets) return (
    <Card>
      <Stat value={String(meals.filter((meal) => meal.date === date).length)} label="Meals logged" />
      <Txt variant="caption" tone="muted">Use your food diary to remember what you ate and what you enjoyed.</Txt>
    </Card>
  );

  return (
    <Card>
      <Row gap={12} align="flex-end" justify="space-between" style={{ marginBottom: SPACE.sm }}>
        <Stat value={formatNumber(totals.kcal)} unit={`of ${formatNumber(targets.kcal)} kcal`} label="Eaten" color={DATA.calories} />
        <Txt variant="caption" tone="muted" num>
          {totals.kcal <= targets.kcal ? `${formatNumber(targets.kcal - totals.kcal)} left` : `${formatNumber(totals.kcal - targets.kcal)} over`}
        </Txt>
      </Row>
      <Meter value={totals.kcal} max={targets.kcal} color={DATA.calories} height={12} />
      <View style={styles.macros}>
        <Macro label="Protein" value={totals.protein} target={targets.protein} color={DATA.protein} />
        <Macro label="Carbs" value={totals.carbs} target={targets.carbs} color={DATA.carbs} />
        <Macro label="Fat" value={totals.fat} target={targets.fat} color={DATA.fat} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  macros: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.md, marginTop: SPACE.md },
});
