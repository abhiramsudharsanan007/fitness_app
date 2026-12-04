// One metric in depth, like a category page in Apple Health or Samsung Health:
// week, month, 6-month and year views, highlights, every logged value (tap to
// correct, or delete), and what the number means.
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { About, EntryList, fmt, Headline, Highlights } from "@/components/metric/parts";
import { BarChart, Button, Card, Cell, ConfirmSheet, EmptyState, Grid, LineChart, Screen, Segmented } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { series } from "@/lib/analytics";
import { relativeDay } from "@/lib/date";
import { DEFAULT_ACTIVE_MINUTES } from "@/lib/health";
import { compareLine, METRIC_KINDS, MetricKind, metricEntries, metricStats, metricValue, METRICS, rangeKeys, rangeLabel } from "@/lib/metrics";
import { fromKg } from "@/lib/units";
import { useStore } from "@/lib/store";
import { offerUndo } from "@/lib/undo";

const RANGES = [
  { value: 7, label: "Week" },
  { value: 30, label: "Month" },
  { value: 182, label: "6 months" },
  { value: 365, label: "Year" },
] as const;
type Range = (typeof RANGES)[number]["value"];

const QUICK: Record<MetricKind, QuickKind> = { steps: "steps", exercise: "active", sleep: "sleep", water: "water", weight: "weight" };

export default function MetricPage() {
  const params = useLocalSearchParams<{ kind: string }>();
  const kind: MetricKind = METRIC_KINDS.includes(params.kind as MetricKind) ? (params.kind as MetricKind) : "steps";
  const unit = useStore((s) => s.settings.weightUnit ?? "kg");
  // Weight pages work in the chosen unit; everything else is unit-free.
  const info = kind === "weight" ? { ...METRICS.weight, unit } : METRICS[kind];
  const color = DATA[info.color];

  const days = useStore((s) => s.days);
  const daySources = useStore((s) => s.daySources);
  const weights = useStore((s) => s.weights);
  const workouts = useStore((s) => s.workouts);
  const targets = useStore((s) => s.targets);
  const goalWeight = useStore((s) => s.profile.goalWeight);
  const updateDay = useStore((s) => s.updateDay);
  const removeWeight = useStore((s) => s.removeWeight);

  const [range, setRange] = useState<Range>(7);
  const [log, setLog] = useState<{ date?: string } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const shown = useMemo(() => (unit === "kg" ? weights : weights.map((w) => ({ ...w, kg: fromKg(w.kg, unit) }))), [weights, unit]);
  const data = useMemo(() => ({ days, daySources, weights: shown, workouts }), [days, daySources, shown, workouts]);
  const keys = useMemo(() => rangeKeys(range), [range]);
  const stats = useMemo(() => metricStats(kind, keys, data), [kind, keys, data]);
  const before = useMemo(() => metricStats(kind, rangeKeys(range, 1), data), [kind, range, data]);
  const entries = useMemo(() => metricEntries(kind, data), [kind, data]);

  const goal = {
    steps: targets.steps,
    exercise: targets.activeMinutes ?? DEFAULT_ACTIVE_MINUTES,
    sleep: targets.sleepHours,
    water: targets.waterMl / 1000,
    weight: fromKg(goalWeight, unit),
  }[kind];
  const hit = keys.filter((k) => (metricValue(kind, k, data) ?? 0) >= goal).length;
  const chart = useMemo(() => series(keys, (k) => metricValue(kind, k, data)), [keys, kind, data]);
  const weightPoints = keys.map((k) => metricValue("weight", k, data)).filter((v): v is number => v !== null);

  const back = () => (router.canGoBack() ? router.back() : router.navigate("/"));
  const remove = (date: string) => {
    const what = `${info.title} for ${relativeDay(date).toLowerCase()} deleted`;
    if (kind === "weight") {
      const old = useStore.getState().weights.find((w) => w.date === date);
      removeWeight(date);
      if (old) offerUndo(what, () => useStore.getState().logWeight(old.kg, date));
    } else {
      const field = info.field!;
      const old = useStore.getState().days[date]?.[field];
      updateDay(date, { [field]: undefined });
      if (old !== undefined) offerUndo(what, () => useStore.getState().updateDay(date, { [field]: old }));
    }
    setDeleting(null);
  };

  return (
    <Screen title={info.title} onBack={back} action={<Button label="Add data" icon="add" variant="secondary" size="sm" onPress={() => setLog({})} />}>
      <View style={{ gap: SPACE.stack }}>
        <Segmented value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r.value, label: r.label }))} />
        <Card>
          <View style={{ gap: SPACE.md }}>
            <Headline info={info} stats={stats} range={rangeLabel(keys)} compare={compareLine(kind, stats.value, before.value, range)} color={color} />
            {kind === "weight" ? (
              weightPoints.length > 1 ? (
                <LineChart points={weightPoints} color={color} goal={goal} height={200} />
              ) : (
                <EmptyState icon="scale-outline" title="Not enough weigh-ins" body="Log at least two in this period to see your trend." />
              )
            ) : (
              <BarChart
                data={chart}
                color={color}
                goal={goal}
                height={200}
                latestLabel={range > 31 ? "This week" : "Today"}
                format={(v) => `${fmt(info, v)} ${info.unit}`}
              />
            )}
          </View>
        </Card>
        <Grid>
          <Cell>
            <Highlights info={info} stats={stats} days={range} goal={goal} hit={hit} />
          </Cell>
          <Cell>
            <About info={info} />
          </Cell>
          <Cell span={2}>
            <EntryList info={info} entries={entries} onEdit={(date) => setLog({ date })} onDelete={setDeleting} />
          </Cell>
        </Grid>
      </View>

      <QuickLog kind={log ? QUICK[kind] : null} date={log?.date} onClose={() => setLog(null)} />
      <ConfirmSheet
        visible={!!deleting}
        title={`Delete ${info.title.toLowerCase()} for ${deleting ? relativeDay(deleting) : ""}?`}
        body="This removes it from this device and your account."
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleting && remove(deleting)}
        onClose={() => setDeleting(null)}
      />
    </Screen>
  );
}

/** The static web build makes one page per metric, so links like /metric/sleep load directly. */
export function generateStaticParams() {
  return METRIC_KINDS.map((kind) => ({ kind }));
}
