// Progress → Trends: the last week, month or three months against the period
// before. The cards live in components/trends and components/insights.
import { View } from "react-native";

import { Awards } from "@/components/insights/Awards";
import { SmartTarget } from "@/components/insights/SmartTarget";
import { WeeklyReview } from "@/components/insights/WeeklyReview";
import { ActivityCard, CaloriesCard, FoodsCard, MacrosCard, MealTimesCard, TrainingCard, WeightCard } from "@/components/trends/Cards";
import { KpiGrid } from "@/components/trends/KpiGrid";
import { PeriodSummary } from "@/components/trends/PeriodSummary";
import { RingHistory } from "@/components/trends/RingHistory";
import { useTrends } from "@/components/trends/useTrends";
import { Cell, Grid, Segmented } from "@/components/ui";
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
  return (
    <View style={{ gap: SPACE.stack }}>
      <Segmented fill value={range} onChange={onRange} options={RANGES} />
      {hasTargets && <KpiGrid t={t} />}
      <Grid>
        {hasTargets && <Cell span={2}>
          <RingHistory t={t} />
        </Cell>}
        {(hasTargets ? [CaloriesCard, MacrosCard, ActivityCard, MealTimesCard, TrainingCard, WeightCard, FoodsCard] : [ActivityCard, TrainingCard, MealTimesCard]).map((C) => (
          <Cell key={C.name}>
            <C t={t} />
          </Cell>
        ))}
      </Grid>
      {hasTargets && <>
        <Grid><Cell><WeeklyReview /></Cell><Cell><SmartTarget /></Cell></Grid>
        <PeriodSummary t={t} />
        <Awards />
      </>}
    </View>
  );
}
