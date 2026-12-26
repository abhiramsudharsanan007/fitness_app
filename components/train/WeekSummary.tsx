// Workouts, volume and time this week (Monday first, like the planner), with volume per day.
import { useMemo } from "react";

import { BarChart, Card, Row, SectionTitle, Stat } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { formatLength, formatNumber, shortDay, todayKey } from "@/lib/date";
import { weekDates } from "@/lib/plan";
import { useStore } from "@/lib/store";

export function WeekSummary() {
  const workouts = useStore((s) => s.workouts);
  const today = todayKey();
  const week = useMemo(() => weekDates(today), [today]);
  const recent = useMemo(() => workouts.filter((w) => week.includes(w.date)), [workouts, week]);
  const volume = recent.reduce((a, w) => a + w.volume, 0);
  const time = recent.reduce((a, w) => a + w.durationSec, 0);
  const byDay = week.map((k) => ({ key: k, label: shortDay(k), value: recent.filter((w) => w.date === k).reduce((a, w) => a + w.volume, 0) }));
  return (
    <Card>
      <SectionTitle title="This week so far" />
      <Row gap={SPACE.lg} wrap justify="space-between" align="flex-start" style={{ marginBottom: SPACE.lg }}>
        <Stat size="metricSm" value={String(recent.length)} label="Workouts" />
        <Stat size="metricSm" value={formatNumber(volume)} unit="kg" label="Volume" color={DATA.training} />
        <Stat size="metricSm" value={formatLength(time)} label="Time" />
      </Row>
      <BarChart data={byDay} current={today} color={DATA.training} format={(v) => `${formatNumber(v)} kg`} height={120} />
    </Card>
  );
}
