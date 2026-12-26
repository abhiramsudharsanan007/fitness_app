// Progress → Trends: the last week, month or three months against the period
// before. The cards live in components/trends and components/insights.
import { useState } from "react";
import { View } from "react-native";

import { Awards } from "@/components/insights/Awards";
import { LevelCard } from "@/components/insights/LevelCard";
import { SmartTarget } from "@/components/insights/SmartTarget";
import { WeeklyReview } from "@/components/insights/WeeklyReview";
import { ActivityCard, CaloriesCard, FoodsCard, MacrosCard, MealTimesCard, TrainingCard, WeightCard } from "@/components/trends/Cards";
import { KpiGrid } from "@/components/trends/KpiGrid";
import { PeriodSummary } from "@/components/trends/PeriodSummary";
import { RangeCard } from "@/components/trends/RangeCard";
import { RingHistory } from "@/components/trends/RingHistory";
import { useTrends } from "@/components/trends/useTrends";
import { Button, Cell, Grid, Segmented } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import type { RangeDays } from "@/lib/analytics";
import { hasNutritionTargets } from "@/lib/health";
import { useStore } from "@/lib/store";

export const RANGES: { value: RangeDays; label: string }[] = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "3 months" },
];

export function TrendsView({ range, onRange }: { range: RangeDays; onRange: (r: RangeDays) => void }) {
  const t = useTrends(range);
  const hasTargets = useStore((s) => hasNutritionTargets(s.profile));
  // Four charts answer most questions; the rest open on request.
  const [more, setMore] = useState(false);
  const cards = hasTargets
    ? [CaloriesCard, ActivityCard, TrainingCard, WeightCard, ...(more ? [MacrosCard, MealTimesCard, FoodsCard] : [])]
    : [ActivityCard, TrainingCard, MealTimesCard];
  return (
    <View style={{ gap: SPACE.stack }}>
      <Segmented fill value={range} onChange={onRange} options={RANGES} />
      <RangeCard range={range} />
      {hasTargets && <KpiGrid t={t} />}
      <Grid>
        {hasTargets && more && <Cell span={2}>
          <RingHistory t={t} />
        </Cell>}
        {cards.map((C) => (
          <Cell key={C.name}>
            <C t={t} />
          </Cell>
        ))}
      </Grid>
      {hasTargets && <Button label={more ? "Show less" : "Rings and more about your food"} icon={more ? "chevron-up" : "chevron-down"} variant="secondary" onPress={() => setMore(!more)} style={{ alignSelf: "center" }} />}
      {!hasTargets && <LevelCard />}
      {hasTargets && <>
        <Grid><Cell><WeeklyReview /></Cell><Cell><SmartTarget /></Cell></Grid>
        <PeriodSummary t={t} />
        <LevelCard />
        <Awards />
      </>}
    </View>
  );
}
