// Eight headline numbers, each against the previous period.
import { StyleSheet, View } from "react-native";

import { Delta, Dot, Row, Txt } from "@/components/ui";
import { DATA, RADIUS } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { change } from "@/lib/analytics";
import { formatNumber, trainingTime } from "@/lib/date";
import { useWeightUnit } from "@/lib/units";
import type { Trends } from "./useTrends";

function Kpi({ label, value, unit, delta, color, note }: { label: string; value: string; unit?: string; delta?: number | null; color: string; note?: string }) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  return (
    <View style={[styles.kpi, { backgroundColor: c.surface, borderColor: c.hairline, flexBasis: isWide ? "22%" : "46%" }]}>
      <Row gap={6}>
        <Dot color={color} />
        <Txt variant="captionStrong" tone="muted" numberOfLines={1}>
          {label}
        </Txt>
      </Row>
      <Txt variant="metricSm" num numberOfLines={1}>
        {value}
        {unit && value !== "–" ? (
          <Txt variant="caption" tone="muted">
            {" "}
            {unit}
          </Txt>
        ) : null}
      </Txt>
      {note ? (
        <Txt variant="footnote" tone="subtle">
          {note}
        </Txt>
      ) : (
        <Delta value={delta ?? null} suffix="vs previous" />
      )}
    </View>
  );
}

// An average over no logged days isn't 0; show a dash and say so.
const none = (days: number) => (days ? null : "–");
const empty = (days: number, text: string) => (days ? undefined : text);

export function KpiGrid({ t }: { t: Trends }) {
  const { now, before, weightDelta, rangeWeights } = t;
  const u = useWeightUnit();
  return (
    <View style={styles.grid}>
      <Kpi label="Avg calories" value={none(now.foodDays) ?? formatNumber(now.avgKcal)} unit="kcal" delta={change(now.avgKcal, before.avgKcal)} color={DATA.calories} note={empty(now.foodDays, "No meals logged")} />
      <Kpi label="Avg protein" value={none(now.foodDays) ?? formatNumber(now.avgProtein)} unit="g" delta={change(now.avgProtein, before.avgProtein)} color={DATA.protein} note={empty(now.foodDays, "No meals logged")} />
      <Kpi label="Workouts" value={String(now.workouts)} unit={trainingTime(now.trainingMinutes).trim() || undefined} delta={change(now.workouts, before.workouts)} color={DATA.training} />
      <Kpi label="Volume lifted" value={formatNumber(now.volume)} unit="kg" delta={change(now.volume, before.volume)} color={DATA.training} />
      <Kpi label="Avg steps" value={none(now.stepDays) ?? formatNumber(now.avgSteps)} delta={change(now.avgSteps, before.avgSteps)} color={DATA.steps} note={empty(now.stepDays, "No steps logged")} />
      <Kpi label="Avg sleep" value={none(now.sleepDays) ?? formatNumber(now.avgSleep, 1)} unit="h" delta={change(now.avgSleep, before.avgSleep)} color={DATA.sleep} note={empty(now.sleepDays, "No sleep logged")} />
      <Kpi label="Avg water" value={none(now.waterDays) ?? formatNumber(now.avgWaterMl / 1000, 1)} unit="L" delta={change(now.avgWaterMl, before.avgWaterMl)} color={DATA.water} note={empty(now.waterDays, "No water logged")} />
      <Kpi
        label="Weight change"
        value={weightDelta === null ? "–" : `${weightDelta > 0 ? "+" : ""}${formatNumber(u.show(weightDelta), 1)}`}
        unit={weightDelta === null ? undefined : u.unit}
        color={DATA.weight}
        note={weightDelta === null ? "Log weight to see this" : rangeWeights.length < 2 ? "One weigh-in so far" : `${rangeWeights.length} weigh-ins`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  kpi: { borderWidth: 1, borderRadius: RADIUS.lg, padding: 14, gap: 4, flexGrow: 1, minWidth: 0 },
});
