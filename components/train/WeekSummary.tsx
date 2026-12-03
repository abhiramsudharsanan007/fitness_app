// Workouts, volume and time over the last 7 days, with volume per day.
import { useMemo } from "react";

import { BarChart, Card, Row, SectionTitle, Stat } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { formatLength, formatNumber, lastNDays, shortDay } from "@/lib/date";
import { useStore } from "@/lib/store";

export function WeekSummary() {
  const workouts = useStore((s) => s.workouts);
  const week = lastNDays(7);
  const recent = useMemo(() => workouts.filter((w) => week.includes(w.date)), [workouts, week]);
  const volume = recent.reduce((a, w) => a + w.volume, 0);
  const time = recent.reduce((a, w) => a + w.durationSec, 0);
  const byDay = week.map((k) => ({ key: k, label: shortDay(k), value: recent.filter((w) => w.date === k).reduce((a, w) => a + w.volume, 0) }));
  return (
    <Card>
      <SectionTitle title="Last 7 days" />
      <Row gap={SPACE.xl} wrap align="flex-start" style={{ marginBottom: SPACE.lg }}>
        <Stat value={String(recent.length)} label="Workouts" />
        <Stat value={formatNumber(volume)} unit="kg" label="Volume" color={DATA.training} />
        <Stat value={formatLength(time)} label="Time" />
      </Row>
      <BarChart data={byDay} color={DATA.training} format={(v) => `${formatNumber(v)} kg`} height={120} />
    </Card>
  );
}
