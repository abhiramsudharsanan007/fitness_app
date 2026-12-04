// The chart cards on Trends: calories, macros, activity, meal times,
// training, weight and favourite foods.
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { BarChart, Card, Divided, Dot, EmptyState, LineChart, Meter, Row, SectionTitle, Segmented, SplitBar, Txt } from "@/components/ui";
import { DATA, SPACE, TABULAR } from "@/constants/theme";
import { exerciseMinutes, series, topExercises, topFoods } from "@/lib/analytics";
import { formatNumber, relativeDay, trainingTime } from "@/lib/date";
import { DEFAULT_ACTIVE_MINUTES } from "@/lib/health";
import { macroSplit, MEAL_TYPES, useStore } from "@/lib/store";
import { useWeightUnit } from "@/lib/units";
import type { Trends } from "./useTrends";

/** A name on the left, a detail on the right. */
function ListRow({ name, detail }: { name: string; detail: string }) {
  return (
    <Row gap={12} style={styles.listRow}>
      <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>
        {name}
      </Txt>
      <Txt variant="caption" tone="muted" num>
        {detail}
      </Txt>
    </Row>
  );
}

export function CaloriesCard({ t }: { t: Trends }) {
  const meals = useStore((s) => s.meals);
  const data = useMemo(
    () =>
      series(t.keys, (k) => {
        const list = meals.filter((m) => m.date === k);
        return list.length ? list.reduce((a, m) => a + m.kcal, 0) : null;
      }),
    [t.keys, meals],
  );
  const { now, targets } = t;
  return (
    <Card>
      <SectionTitle
        title="Calories"
        detail={
          now.foodDays
            ? `Averaging ${formatNumber(now.avgKcal)} kcal on ${now.foodDays} logged ${now.foodDays === 1 ? "day" : "days"}. Target ${formatNumber(targets.kcal)}.`
            : "No meals logged in this period"
        }
      />
      <BarChart data={data} color={DATA.calories} goal={targets.kcal} latestLabel={t.latestLabel} format={(v) => `${formatNumber(v)} kcal`} />
    </Card>
  );
}

export function MacrosCard({ t }: { t: Trends }) {
  const { now, targets } = t;
  const split = macroSplit({ protein: now.avgProtein, carbs: now.avgCarbs, fat: now.avgFat });
  const target = macroSplit(targets);
  const bar = (s: typeof split) => [
    { key: "p", value: s.protein, color: DATA.protein },
    { key: "c", value: s.carbs, color: DATA.carbs },
    { key: "f", value: s.fat, color: DATA.fat },
  ];
  return (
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
            <SplitBar parts={bar(split)} />
            <Txt variant="footnote" tone="muted">
              Target
            </Txt>
            <SplitBar height={6} parts={bar(target)} />
          </View>
          {(
            [
              ["Protein", now.avgProtein, targets.protein, split.protein, DATA.protein],
              ["Carbs", now.avgCarbs, targets.carbs, split.carbs, DATA.carbs],
              ["Fat", now.avgFat, targets.fat, split.fat, DATA.fat],
            ] as const
          ).map(([label, g, goal, share, color]) => (
            <Row key={label} gap={10}>
              <Dot color={color} />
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
                  / {formatNumber(goal)} g
                </Txt>
              </Txt>
            </Row>
          ))}
          {now.avgFiber > 0 && (
            <Txt variant="caption" tone="muted" num>
              Fibre averages {formatNumber(now.avgFiber)} g a day.
            </Txt>
          )}
        </View>
      )}
    </Card>
  );
}

type ActivityMetric = "steps" | "exercise" | "sleep" | "water";

export function ActivityCard({ t }: { t: Trends }) {
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const [metric, setMetric] = useState<ActivityMetric>("steps");
  const { targets } = t;
  const cfg: Record<ActivityMetric, { color: string; goal: number; fmt: (v: number) => string; value: (k: string) => number | null }> = {
    steps: { color: DATA.steps, goal: targets.steps, fmt: (v) => `${formatNumber(v)} steps`, value: (k) => days[k]?.steps ?? null },
    exercise: {
      color: DATA.training,
      goal: targets.activeMinutes ?? DEFAULT_ACTIVE_MINUTES,
      fmt: (v) => `${formatNumber(v)} min`,
      value: (k) => exerciseMinutes(k, workouts, days) || null,
    },
    sleep: { color: DATA.sleep, goal: targets.sleepHours, fmt: (v) => `${formatNumber(v, 1)} h`, value: (k) => days[k]?.sleepHours ?? null },
    water: { color: DATA.water, goal: targets.waterMl / 1000, fmt: (v) => `${formatNumber(v, 1)} L`, value: (k) => (days[k]?.waterMl ? days[k]!.waterMl! / 1000 : null) },
  };
  const m = cfg[metric];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => series(t.keys, m.value), [t.keys, days, workouts, metric]);
  return (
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
      <BarChart data={data} color={m.color} goal={m.goal} latestLabel={t.latestLabel} format={m.fmt} />
    </Card>
  );
}

export function MealTimesCard({ t }: { t: Trends }) {
  const { now } = t;
  const max = Math.max(1, ...MEAL_TYPES.map((m) => now.mealKcal[m]));
  return (
    <Card>
      <SectionTitle title="When you eat" detail="Average calories per meal on logged days" />
      {now.foodDays === 0 ? (
        <EmptyState icon="time-outline" title="No meals yet" body="See how your calories spread across breakfast, lunch, dinner and snacks." />
      ) : (
        <View style={{ gap: SPACE.md }}>
          {MEAL_TYPES.map((m) => (
            <View key={m} style={{ gap: 6 }}>
              <Row justify="space-between">
                <Txt variant="body" style={{ textTransform: "capitalize" }}>
                  {m}
                </Txt>
                <Txt variant="bodyStrong" num>
                  {formatNumber(now.mealKcal[m])}
                  <Txt variant="caption" tone="muted">
                    {" "}
                    kcal{now.avgKcal > 0 ? `, ${Math.round((now.mealKcal[m] / now.avgKcal) * 100)}%` : ""}
                  </Txt>
                </Txt>
              </Row>
              <Meter value={now.mealKcal[m]} max={max} color={DATA.calories} height={8} />
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

export function TrainingCard({ t }: { t: Trends }) {
  const workouts = useStore((s) => s.workouts);
  const data = useMemo(() => series(t.keys, (k) => workouts.filter((w) => w.date === k).reduce((a, w) => a + w.volume, 0), "sum"), [t.keys, workouts]);
  const lifts = useMemo(() => topExercises(t.keys, workouts), [t.keys, workouts]);
  const { now } = t;
  return (
    <Card>
      <SectionTitle
        title="Training"
        detail={
          now.workouts
            ? `${now.workouts} ${now.workouts === 1 ? "workout" : "workouts"}, ${formatNumber(now.volume)} kg lifted${trainingTime(now.trainingMinutes)}`
            : "No workouts in this period"
        }
      />
      <BarChart data={data} color={DATA.training} latestLabel={t.latestLabel} format={(v) => `${formatNumber(v)} kg lifted`} height={110} />
      {lifts.length > 0 && (
        <View style={{ marginTop: SPACE.md }}>
          <Txt variant="captionStrong" tone="muted" style={{ marginBottom: 4 }}>
            Most trained
          </Txt>
          <Divided>
            {lifts.map((l) => (
              <ListRow key={l.name} name={l.name} detail={`${l.sets} ${l.sets === 1 ? "set" : "sets"}${l.best > 0 ? `, best ${formatNumber(l.best, 1)} kg` : ""}`} />
            ))}
          </Divided>
        </View>
      )}
    </Card>
  );
}

export function WeightCard({ t }: { t: Trends }) {
  const goal = useStore((s) => s.profile.goalWeight);
  const u = useWeightUnit();
  const { rangeWeights, weightDelta } = t;
  return (
    <Card>
      <SectionTitle
        title="Weight"
        detail={
          rangeWeights.length > 1 && weightDelta !== null
            ? `${Math.abs(weightDelta) < 0.05 ? "No change" : `${weightDelta < 0 ? "Down" : "Up"} ${u.fmt(Math.abs(weightDelta))}`} this ${t.period}. Goal ${u.fmt(goal)}.`
            : rangeWeights.length === 1
              ? "One more weigh-in in this period draws your trend"
              : "Log at least two weigh-ins in this period to see a trend"
        }
      />
      {rangeWeights.length > 1 ? (
        <LineChart points={rangeWeights.map((w) => u.show(w.kg))} color={DATA.weight} height={140} />
      ) : rangeWeights.length === 1 ? (
        <OneWeighIn kg={rangeWeights[0].kg} date={rangeWeights[0].date} goal={goal} />
      ) : (
        <EmptyState icon="scale-outline" title="No weigh-ins" body="Log your weight from Today or Body." />
      )}
    </Card>
  );
}

/** A single reading: the number and how far it is from the goal, instead of a lone dot on an empty chart. */
function OneWeighIn({ kg, date, goal }: { kg: number; date: string; goal: number }) {
  const u = useWeightUnit();
  const gap = kg - goal;
  return (
    <View style={styles.oneWeight}>
      <View>
        <Txt variant="metric" style={TABULAR}>
          {u.fmt(kg)}
        </Txt>
        <Txt variant="footnote" tone="muted">
          {relativeDay(date)}
        </Txt>
      </View>
      {goal > 0 && (
        <Txt variant="caption" tone="muted" style={{ flexShrink: 1, textAlign: "right" }}>
          {Math.abs(gap) < 0.05 ? "Right at your goal" : `${u.fmt(Math.abs(gap))} ${gap > 0 ? "above" : "below"} your goal of ${u.fmt(goal)}`}
        </Txt>
      )}
    </View>
  );
}

export function FoodsCard({ t }: { t: Trends }) {
  const meals = useStore((s) => s.meals);
  const foods = useMemo(() => topFoods(t.keys, meals), [t.keys, meals]);
  return (
    <Card>
      <SectionTitle title="Most logged foods" detail={foods.length ? undefined : "Nothing logged in this period"} />
      <Divided>
        {foods.map((f) => (
          <ListRow key={f.name} name={f.name} detail={f.count === 1 ? `once, ${formatNumber(f.kcal)} kcal` : `${f.count} times, ${formatNumber(f.kcal / f.count)} kcal each`} />
        ))}
      </Divided>
    </Card>
  );
}

const styles = StyleSheet.create({
  listRow: { paddingVertical: 10 },
  oneWeight: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: SPACE.md, paddingTop: SPACE.sm },
});
