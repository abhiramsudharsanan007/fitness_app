// The cards under the Today hero: this week's rings, training, today's meals,
// sleep and weight.
import { router } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";

import { Rings } from "@/components/health/Rings";
import { BarChart, Button, Card, EmptyState, LineChart, Row, SectionTitle, Stat, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { dayRings, ringsClosed } from "@/lib/analytics";
import { formatNumber, lastNDays, shortDay, todayKey } from "@/lib/date";
import { dayTotals, MEAL_TYPES, useStore } from "@/lib/store";

const useWeek = () => useMemo(() => lastNDays(7), []);

export function WeekRingsCard() {
  const { isWide } = useLayout();
  const today = todayKey();
  const week = useWeek();
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const targets = useStore((s) => s.targets);
  const weekRings = useMemo(
    () => week.map((k) => ({ key: k, rings: dayRings(k, { meals, days, workouts, weights, targets }) })),
    [week, meals, days, workouts, weights, targets],
  );
  return (
    <Card>
      <SectionTitle
        title="Rings this week"
        detail={`${weekRings.filter((d) => ringsClosed(d.rings) === 3).length} of 7 days with all three closed`}
        action={<Button label="Trends" variant="plain" onPress={() => router.navigate("/trends")} />}
      />
      <Row gap={4} justify="space-between">
        {weekRings.map((d) => (
          <View key={d.key} style={{ alignItems: "center", gap: 6, flex: 1 }}>
            <Rings rings={d.rings} size={isWide ? 44 : 38} label={d.key} />
            <Txt variant="footnote" tone={d.key === today ? "ink" : "subtle"}>
              {shortDay(d.key)}
            </Txt>
          </View>
        ))}
      </Row>
    </Card>
  );
}

export function TrainingCard() {
  const week = useWeek();
  const workouts = useStore((s) => s.workouts);
  const weekWorkouts = useMemo(() => workouts.filter((w) => week.includes(w.date)), [workouts, week]);
  const volume = week.map((k) => ({ key: k, label: shortDay(k), value: weekWorkouts.filter((w) => w.date === k).reduce((a, w) => a + w.volume, 0) }));
  const n = weekWorkouts.length;
  return (
    <Card>
      <SectionTitle title="Training" detail={n ? `${n} ${n === 1 ? "workout" : "workouts"} in the last 7 days` : "No workouts in the last 7 days"} />
      <BarChart data={volume} color={DATA.training} format={(v) => `${formatNumber(v)} kg lifted`} />
    </Card>
  );
}

export function MealsCard() {
  const today = todayKey();
  const meals = useStore((s) => s.meals);
  const todayMeals = useMemo(() => meals.filter((m) => m.date === today), [meals, today]);
  const totals = dayTotals(todayMeals);
  return (
    <Card>
      <SectionTitle
        title="Meals"
        detail={`${formatNumber(totals.protein)} g protein, ${formatNumber(totals.carbs)} g carbs, ${formatNumber(totals.fat)} g fat`}
        action={<Button label="Add" variant="plain" icon="add" onPress={() => router.navigate("/food")} />}
      />
      {todayMeals.length === 0 ? (
        <EmptyState icon="restaurant-outline" title="No meals yet" body="Type what you ate, like “2 idlis with sambar”, and the calories are worked out for you." />
      ) : (
        <View style={{ gap: 12 }}>
          {MEAL_TYPES.map((type) => {
            const list = todayMeals.filter((m) => m.meal === type);
            if (!list.length) return null;
            return (
              <Row key={type} gap={12}>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong" style={{ textTransform: "capitalize" }}>
                    {type}
                  </Txt>
                  <Txt variant="caption" tone="muted" numberOfLines={1}>
                    {list.map((m) => m.name).join(", ")}
                  </Txt>
                </View>
                <Txt variant="bodyStrong" num>
                  {formatNumber(list.reduce((a, m) => a + m.kcal, 0))}
                  <Txt variant="caption" tone="muted">
                    {" "}
                    kcal
                  </Txt>
                </Txt>
              </Row>
            );
          })}
        </View>
      )}
    </Card>
  );
}

export function SleepCard({ onLog }: { onLog: () => void }) {
  const week = useWeek();
  const days = useStore((s) => s.days);
  const goal = useStore((s) => s.targets.sleepHours);
  const last = days[todayKey()]?.sleepHours;
  const data = week.map((k) => ({ key: k, label: shortDay(k), value: days[k]?.sleepHours ?? 0 }));
  return (
    <Card>
      <SectionTitle
        title="Sleep"
        detail={last ? `${formatNumber(last, 2)} hours last night` : "Not logged for last night"}
        action={<Button label={last ? "Edit" : "Log"} variant="plain" onPress={onLog} />}
      />
      <BarChart data={data} color={DATA.sleep} goal={goal} format={(v) => `${formatNumber(v, 2)} h`} height={110} />
    </Card>
  );
}

export function WeightCard({ onLog }: { onLog: () => void }) {
  const weights = useStore((s) => s.weights);
  const goal = useStore((s) => s.profile.goalWeight);
  const latest = weights[weights.length - 1]?.kg;
  const change = latest && weights[0] ? latest - weights[0].kg : 0;
  return (
    <Card>
      <SectionTitle
        title="Weight"
        detail={
          latest
            ? weights.length > 1
              ? `${change <= 0 ? "Down" : "Up"} ${formatNumber(Math.abs(change), 1)} kg since you started`
              : `Goal ${formatNumber(goal, 1)} kg`
            : "Add your first weigh-in"
        }
        action={<Button label="Log" variant="plain" onPress={onLog} />}
      />
      {latest ? (
        <View style={{ gap: SPACE.sm }}>
          <Stat value={formatNumber(latest, 1)} unit="kg" label="Latest" color={DATA.weight} />
          <LineChart points={weights.slice(-30).map((w) => w.kg)} color={DATA.weight} goal={goal} height={96} />
        </View>
      ) : null}
    </Card>
  );
}
