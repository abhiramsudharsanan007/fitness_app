import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Rings } from "@/components/health/Rings";
import { SmartTarget } from "@/components/insights/SmartTarget";
import { WeeklyReview } from "@/components/insights/WeeklyReview";
import { Awards } from "@/components/insights/Awards";
import {
  BarChart,
  Card,
  Cell,
  Delta,
  EmptyState,
  Grid,
  LineChart,
  Meter,
  Screen,
  SectionTitle,
  Segmented,
  SplitBar,
  Txt,
} from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import {
  change,
  dayRings,
  exerciseMinutes,
  Logs,
  periodKeys,
  RangeDays,
  ringsClosed,
  series,
  summarize,
  topExercises,
  topFoods,
} from "@/lib/analytics";
import { formatNumber, fromKey, shortDay } from "@/lib/date";
import { DEFAULT_ACTIVE_MINUTES } from "@/lib/health";
import { macroSplit, MEAL_TYPES, useStore } from "@/lib/store";

const RANGES: { value: RangeDays; label: string }[] = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "3 months" },
];

type ActivityMetric = "steps" | "exercise" | "sleep" | "water";

/** One headline number with its change against the previous period. */
function Kpi({ label, value, unit, delta, color, note }: { label: string; value: string; unit?: string; delta?: number | null; color: string; note?: string }) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  return (
    <View style={[styles.kpi, { backgroundColor: c.surface, borderColor: c.hairline, flexBasis: isWide ? "22%" : "46%" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Txt variant="captionStrong" tone="muted" numberOfLines={1}>
          {label}
        </Txt>
      </View>
      <Txt variant="metricSm" num numberOfLines={1}>
        {value}
        {unit ? (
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

/** Ring history: rings for short ranges, a heat grid for three months. */
function RingHistory({ keys, logs }: { keys: string[]; logs: Logs }) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const days = useMemo(() => keys.map((k) => ({ key: k, rings: dayRings(k, logs) })), [keys, logs]);

  if (keys.length <= 7) {
    return (
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {days.map((d) => (
          <View key={d.key} style={{ alignItems: "center", gap: 6 }}>
            <Rings rings={d.rings} size={isWide ? 64 : 40} label={d.key} />
            <Txt variant="footnote" tone="subtle">
              {shortDay(d.key)}
            </Txt>
          </View>
        ))}
      </View>
    );
  }

  if (keys.length <= 31) {
    // Calendar layout: columns are weekdays, first row padded to the right weekday.
    const lead = (fromKey(keys[0]).getDay() + 6) % 7; // Monday = 0
    const cells: ({ key: string; rings: ReturnType<typeof dayRings> } | null)[] = [...Array(lead).fill(null), ...days];
    return (
      <View style={{ gap: 6 }}>
        <View style={styles.calRow}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <Txt key={i} variant="footnote" tone="subtle" center style={{ flex: 1 }}>
              {d}
            </Txt>
          ))}
        </View>
        <View style={styles.calGrid}>
          {cells.map((d, i) => (
            <View key={d?.key ?? `pad-${i}`} style={styles.calCell}>
              {d && <Rings rings={d.rings} size={isWide ? 40 : 30} label={d.key} />}
            </View>
          ))}
        </View>
      </View>
    );
  }

  // Three months: one square per day, darker for more rings closed.
  const shades = [c.track, `${DATA.steps}55`, `${DATA.steps}99`, DATA.steps];
  return (
    <View style={{ gap: SPACE.sm }}>
      <View style={styles.heat}>
        {days.map((d) => (
          <View
            key={d.key}
            accessible
            accessibilityLabel={`${d.key}: ${ringsClosed(d.rings)} rings closed`}
            style={[styles.heatCell, { backgroundColor: shades[ringsClosed(d.rings)] }]}
          />
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Txt variant="footnote" tone="subtle">
          Rings closed:
        </Txt>
        {shades.map((s, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <View style={[styles.heatCell, { backgroundColor: s }]} />
            <Txt variant="footnote" tone="subtle">
              {i}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function Trends() {
  const { c } = useTheme();
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const targets = useStore((s) => s.targets);
  const goalWeight = useStore((s) => s.profile.goalWeight);

  const [range, setRange] = useState<RangeDays>(7);
  const [metric, setMetric] = useState<ActivityMetric>("steps");

  const logs = useMemo<Logs>(() => ({ meals, days, workouts, weights, targets }), [meals, days, workouts, weights, targets]);
  const keys = useMemo(() => periodKeys(range), [range]);
  const prevKeys = useMemo(() => periodKeys(range, 1), [range]);
  const now = useMemo(() => summarize(keys, logs), [keys, logs]);
  const before = useMemo(() => summarize(prevKeys, logs), [prevKeys, logs]);

  const latestLabel = range > 31 ? "This week" : "Today";
  const calorieSeries = useMemo(
    () =>
      series(keys, (k) => {
        const list = meals.filter((m) => m.date === k);
        return list.length ? list.reduce((a, m) => a + m.kcal, 0) : null;
      }),
    [keys, meals],
  );
  const volumeSeries = useMemo(
    () => series(keys, (k) => workouts.filter((w) => w.date === k).reduce((a, w) => a + w.volume, 0), "sum"),
    [keys, workouts],
  );
  const activitySeries = useMemo(() => {
    const fn: Record<ActivityMetric, (k: string) => number | null> = {
      steps: (k) => days[k]?.steps ?? null,
      exercise: (k) => exerciseMinutes(k, workouts, days) || null,
      sleep: (k) => days[k]?.sleepHours ?? null,
      water: (k) => (days[k]?.waterMl ? days[k]!.waterMl! / 1000 : null),
    };
    return series(keys, fn[metric]);
  }, [keys, days, workouts, metric]);
  const activityCfg: Record<ActivityMetric, { color: string; goal: number; fmt: (v: number) => string }> = {
    steps: { color: DATA.steps, goal: targets.steps, fmt: (v) => `${formatNumber(v)} steps` },
    exercise: { color: DATA.training, goal: targets.activeMinutes ?? DEFAULT_ACTIVE_MINUTES, fmt: (v) => `${formatNumber(v)} min` },
    sleep: { color: DATA.sleep, goal: targets.sleepHours, fmt: (v) => `${formatNumber(v, 1)} h` },
    water: { color: DATA.water, goal: targets.waterMl / 1000, fmt: (v) => `${formatNumber(v, 1)} L` },
  };

  const rangeWeights = useMemo(() => {
    const set = new Set(keys);
    return weights.filter((w) => set.has(w.date));
  }, [weights, keys]);
  const foods = useMemo(() => topFoods(keys, meals), [keys, meals]);
  const lifts = useMemo(() => topExercises(keys, workouts), [keys, workouts]);
  const split = macroSplit({ protein: now.avgProtein, carbs: now.avgCarbs, fat: now.avgFat });
  const targetSplit = macroSplit(targets);
  const weightDelta = now.weightStart !== undefined && now.weightEnd !== undefined ? now.weightEnd - now.weightStart : null;
  const maxMealKcal = Math.max(1, ...MEAL_TYPES.map((t) => now.mealKcal[t]));
  const period = range === 7 ? "week" : range === 30 ? "month" : "three months";

  const nothing = now.loggedDays === 0;
  const { isWide: wide } = useLayout();

  return (
    <Screen title="Trends" subtitle={`Last ${RANGES.find((r) => r.value === range)!.label}, compared with the ${range} days before`}>
      <View style={{ gap: SPACE.stack }}>
        <Segmented value={range} onChange={setRange} options={RANGES} />

        {/* ── Summary tile ── */}
        <View style={[styles.summary, { backgroundColor: c.tile }]}>
          <Txt variant="captionStrong" tone="onTileMuted">
            Your {period}
          </Txt>
          <Txt variant={wide ? "title" : "tagline"} tone="onTile" style={{ maxWidth: 640 }}>
            {nothing
              ? "Nothing logged in this period yet. Log meals, steps or a workout and your trends build up here."
              : `You logged ${now.loggedDays} of ${range} days, trained ${now.workouts} ${now.workouts === 1 ? "time" : "times"} and ${now.perfectDays === 0 ? "haven't closed all three rings on a day yet" : `closed all three rings on ${now.perfectDays} ${now.perfectDays === 1 ? "day" : "days"}`}.`}
          </Txt>
          <View style={styles.summaryStats}>
            {[
              { label: "Days logged", value: `${now.loggedDays}/${range}`, color: DATA.calories },
              { label: "All rings closed", value: String(now.perfectDays), color: DATA.steps },
              { label: "On calorie target", value: `${now.daysOnKcalTarget}/${now.foodDays || 0}`, color: DATA.calories },
              { label: "Active days", value: String(now.activeDays), color: DATA.training },
            ].map((s) => (
              <View key={s.label} style={{ minWidth: 120, flexGrow: 1, flexBasis: wide ? 120 : "40%" }}>
                <Txt variant="metric" tone="onTile" num>
                  {s.value}
                </Txt>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={[styles.dot, { backgroundColor: s.color }]} />
                  <Txt variant="caption" tone="onTileMuted">
                    {s.label}
                  </Txt>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* ── Insights ── */}
        <Grid>
          <Cell>
            <SmartTarget />
          </Cell>
          <Cell>
            <WeeklyReview />
          </Cell>
        </Grid>

        <Awards />

        {/* ── KPIs ── */}
        <View style={styles.kpis}>
            <Kpi label="Avg calories" value={formatNumber(now.avgKcal)} unit="kcal" delta={change(now.avgKcal, before.avgKcal)} color={DATA.calories} />
            <Kpi label="Avg protein" value={formatNumber(now.avgProtein)} unit="g" delta={change(now.avgProtein, before.avgProtein)} color={DATA.protein} />
            <Kpi label="Workouts" value={String(now.workouts)} unit={`in ${formatNumber(now.trainingMinutes)} min`} delta={change(now.workouts, before.workouts)} color={DATA.training} />
            <Kpi label="Volume lifted" value={formatNumber(now.volume)} unit="kg" delta={change(now.volume, before.volume)} color={DATA.training} />
            <Kpi label="Avg steps" value={formatNumber(now.avgSteps)} delta={change(now.avgSteps, before.avgSteps)} color={DATA.steps} />
            <Kpi label="Avg sleep" value={formatNumber(now.avgSleep, 1)} unit="h" delta={change(now.avgSleep, before.avgSleep)} color={DATA.sleep} />
            <Kpi label="Avg water" value={formatNumber(now.avgWaterMl / 1000, 1)} unit="L" delta={change(now.avgWaterMl, before.avgWaterMl)} color={DATA.water} />
            <Kpi
              label="Weight change"
              value={weightDelta === null ? "–" : `${weightDelta > 0 ? "+" : ""}${formatNumber(weightDelta, 1)}`}
              unit={weightDelta === null ? undefined : "kg"}
              color={DATA.weight}
              note={weightDelta === null ? "Log weight to see this" : rangeWeights.length < 2 ? "One weigh-in so far" : `${rangeWeights.length} weigh-ins`}
            />
        </View>

        <Grid>
          {/* ── Rings ── */}
          <Cell span={2}>
            <Card>
              <SectionTitle
                title="Rings"
                detail={`Exercise, Move and Fuel. All three closed on ${now.perfectDays} of ${range} days.`}
              />
              <RingHistory keys={keys} logs={logs} />
            </Card>
          </Cell>

          {/* ── Calories ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Calories"
                detail={now.foodDays ? `Averaging ${formatNumber(now.avgKcal)} kcal on ${now.foodDays} logged ${now.foodDays === 1 ? "day" : "days"}. Target ${formatNumber(targets.kcal)}.` : "No meals logged in this period"}
              />
              <BarChart data={calorieSeries} color={DATA.calories} goal={targets.kcal} latestLabel={latestLabel} format={(v) => `${formatNumber(v)} kcal`} />
            </Card>
          </Cell>

          {/* ── Macros ── */}
          <Cell>
            <Card>
              <SectionTitle title="Macros" detail="Average share of calories, against the split your targets imply" />
              {now.foodDays === 0 ? (
                <EmptyState icon="pie-chart-outline" title="No meals yet" body="Your protein, carbs and fat balance shows up once you log food." />
              ) : (
                <View style={{ gap: SPACE.md }}>
                  <View style={{ gap: 6 }}>
                    <Txt variant="footnote" tone="muted">
                      You
                    </Txt>
                    <SplitBar
                      parts={[
                        { key: "p", value: split.protein, color: DATA.protein },
                        { key: "c", value: split.carbs, color: DATA.carbs },
                        { key: "f", value: split.fat, color: DATA.fat },
                      ]}
                    />
                    <Txt variant="footnote" tone="muted">
                      Target
                    </Txt>
                    <SplitBar
                      height={6}
                      parts={[
                        { key: "p", value: targetSplit.protein, color: DATA.protein },
                        { key: "c", value: targetSplit.carbs, color: DATA.carbs },
                        { key: "f", value: targetSplit.fat, color: DATA.fat },
                      ]}
                    />
                  </View>
                  {(
                    [
                      ["Protein", now.avgProtein, targets.protein, split.protein, DATA.protein],
                      ["Carbs", now.avgCarbs, targets.carbs, split.carbs, DATA.carbs],
                      ["Fat", now.avgFat, targets.fat, split.fat, DATA.fat],
                    ] as const
                  ).map(([label, g, t, share, color]) => (
                    <View key={label} style={styles.macroRow}>
                      <View style={[styles.dot, { backgroundColor: color }]} />
                      <Txt variant="body" style={{ flex: 1 }}>
                        {label}
                      </Txt>
                      <Txt variant="caption" tone="muted" num>
                        {Math.round(share * 100)}%
                      </Txt>
                      <Txt variant="bodyStrong" num style={{ minWidth: 110, textAlign: "right" }}>
                        {formatNumber(g)}
                        <Txt variant="caption" tone="muted">
                          {" "}
                          / {formatNumber(t)} g
                        </Txt>
                      </Txt>
                    </View>
                  ))}
                  {now.avgFiber > 0 && (
                    <Txt variant="caption" tone="muted" num>
                      Fibre averages {formatNumber(now.avgFiber)} g a day.
                    </Txt>
                  )}
                </View>
              )}
            </Card>
          </Cell>

          {/* ── Activity ── */}
          <Cell>
            <Card>
              <SectionTitle title="Activity" detail="Dashed line is your daily goal" />
              <View style={{ marginBottom: SPACE.md }}>
                <Segmented
                  value={metric}
                  onChange={setMetric}
                  options={[
                    { value: "steps", label: "Steps" },
                    { value: "exercise", label: "Exercise" },
                    { value: "sleep", label: "Sleep" },
                    { value: "water", label: "Water" },
                  ]}
                />
              </View>
              <BarChart
                data={activitySeries}
                color={activityCfg[metric].color}
                goal={activityCfg[metric].goal}
                latestLabel={latestLabel}
                format={activityCfg[metric].fmt}
              />
            </Card>
          </Cell>

          {/* ── Meals by time of day ── */}
          <Cell>
            <Card>
              <SectionTitle title="When you eat" detail="Average calories per meal on logged days" />
              {now.foodDays === 0 ? (
                <EmptyState icon="time-outline" title="No meals yet" body="See how your calories spread across breakfast, lunch, dinner and snacks." />
              ) : (
                <View style={{ gap: SPACE.md }}>
                  {MEAL_TYPES.map((t) => (
                    <View key={t} style={{ gap: 6 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                        <Txt variant="body" style={{ textTransform: "capitalize" }}>
                          {t}
                        </Txt>
                        <Txt variant="bodyStrong" num>
                          {formatNumber(now.mealKcal[t])}
                          <Txt variant="caption" tone="muted">
                            {" "}
                            kcal{now.avgKcal > 0 ? `, ${Math.round((now.mealKcal[t] / now.avgKcal) * 100)}%` : ""}
                          </Txt>
                        </Txt>
                      </View>
                      <Meter value={now.mealKcal[t]} max={maxMealKcal} color={DATA.calories} height={8} />
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </Cell>

          {/* ── Training ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Training"
                detail={now.workouts ? `${now.workouts} ${now.workouts === 1 ? "workout" : "workouts"}, ${formatNumber(now.volume)} kg lifted in ${formatNumber(now.trainingMinutes)} min` : "No workouts in this period"}
              />
              <BarChart data={volumeSeries} color={DATA.training} latestLabel={latestLabel} format={(v) => `${formatNumber(v)} kg lifted`} height={110} />
              {lifts.length > 0 && (
                <View style={{ marginTop: SPACE.md }}>
                  <Txt variant="captionStrong" tone="muted" style={{ marginBottom: 4 }}>
                    Most trained
                  </Txt>
                  {lifts.map((l) => (
                    <View key={l.name} style={[styles.listRow, { borderTopColor: c.hairline }]}>
                      <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>
                        {l.name}
                      </Txt>
                      <Txt variant="caption" tone="muted" num>
                        {l.sets} sets{l.best > 0 ? `, best ${formatNumber(l.best, 1)} kg` : ""}
                      </Txt>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </Cell>

          {/* ── Weight ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Weight"
                detail={
                  rangeWeights.length > 1 && weightDelta !== null
                    ? `${weightDelta <= 0 ? "Down" : "Up"} ${formatNumber(Math.abs(weightDelta), 1)} kg this ${period}. Goal ${formatNumber(goalWeight, 1)} kg.`
                    : "Log at least two weigh-ins in this period to see a trend"
                }
              />
              {rangeWeights.length > 0 ? (
                <LineChart points={rangeWeights.map((w) => w.kg)} color={DATA.weight} height={140} />
              ) : (
                <EmptyState icon="scale-outline" title="No weigh-ins" body="Log your weight from Today or Body." />
              )}
            </Card>
          </Cell>

          {/* ── Foods ── */}
          <Cell>
            <Card>
              <SectionTitle title="Most logged foods" detail={foods.length ? undefined : "Nothing logged in this period"} />
              {foods.map((f, i) => (
                <View key={f.name} style={[styles.listRow, i > 0 && { borderTopColor: c.hairline, borderTopWidth: StyleSheet.hairlineWidth }]}>
                  <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>
                    {f.name}
                  </Txt>
                  <Txt variant="caption" tone="muted" num>
                    {f.count === 1 ? "once" : `${f.count} times`}, {formatNumber(f.kcal / f.count)} kcal each
                  </Txt>
                </View>
              ))}
            </Card>
          </Cell>
        </Grid>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4 },
  summary: { borderRadius: RADIUS.xl, padding: SPACE.md + 4, gap: SPACE.md },
  summaryStats: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.lg, marginTop: SPACE.sm },
  kpis: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  kpi: { borderWidth: 1, borderRadius: RADIUS.lg, padding: 14, gap: 4, flexGrow: 1, minWidth: 0 },
  macroRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  listRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  calRow: { flexDirection: "row" },
  calGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  calCell: { width: `${100 / 7}%`, alignItems: "center" },
  heat: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  heatCell: { width: 14, height: 14, borderRadius: 3 },
});
