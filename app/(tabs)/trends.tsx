// Trends: the last week, month or three months against the period before.
// The cards live in components/trends and components/insights.
import { useState } from "react";
import { View } from "react-native";

import { Awards } from "@/components/insights/Awards";
import { SmartTarget } from "@/components/insights/SmartTarget";
import { WeeklyReview } from "@/components/insights/WeeklyReview";
import { ActivityCard, CaloriesCard, FoodsCard, MacrosCard, MealTimesCard, TrainingCard, WeightCard } from "@/components/trends/Cards";
import { KpiGrid } from "@/components/trends/KpiGrid";
import { PeriodSummary } from "@/components/trends/PeriodSummary";
import { RingHistory } from "@/components/trends/RingHistory";
import { useTrends } from "@/components/trends/useTrends";
import { Cell, Grid, Screen, Segmented } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import type { RangeDays } from "@/lib/analytics";

const RANGES: { value: RangeDays; label: string }[] = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "3 months" },
];

export default function Trends() {
  const [range, setRange] = useState<RangeDays>(7);
  const t = useTrends(range);
  const label = RANGES.find((r) => r.value === range)!.label;

  return (
    <Screen title="Trends" subtitle={`Last ${label}, compared with the ${range} days before`}>
      <View style={{ gap: SPACE.stack }}>
        <Segmented value={range} onChange={setRange} options={RANGES} />
        <PeriodSummary t={t} />
        <Grid>
          <Cell>
            <SmartTarget />
          </Cell>
          <Cell>
            <WeeklyReview />
          </Cell>
        </Grid>
        <Awards />
        <KpiGrid t={t} />
        <Grid>
          <Cell span={2}>
            <RingHistory t={t} />
          </Cell>
          {[CaloriesCard, MacrosCard, ActivityCard, MealTimesCard, TrainingCard, WeightCard, FoodsCard].map((C) => (
            <Cell key={C.name}>
              <C t={t} />
            </Cell>
          ))}
        </Grid>
      </View>
    </Screen>
  );
}
