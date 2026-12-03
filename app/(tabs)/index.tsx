import { Ionicons } from "@/components/ui/Icon";
import { router } from "expo-router";
import { ComponentProps, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AccountSheet, Avatar } from "@/components/account/AccountSheet";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { RingLegend, Rings } from "@/components/health/Rings";
import { BarChart, Card, Cell, EmptyState, Grid, LineChart, Meter, Screen, SectionTitle, Stat, Txt, Button } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { formatNumber, greeting, lastNDays, longDate, shortDay, todayKey } from "@/lib/date";
import { dayRings, ringsClosed } from "@/lib/analytics";
import { streak } from "@/lib/health";
import { dayTotals, MEAL_TYPES, useStore } from "@/lib/store";

type IconName = ComponentProps<typeof Ionicons>["name"];

function MeterRow({
  label,
  value,
  target,
  unit,
  color,
  format = (n: number) => formatNumber(n),
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  color: string;
  format?: (n: number) => string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.meterHead}>
        <View style={styles.meterLabel}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Txt variant="bodyStrong" tone="onTile">
            {label}
          </Txt>
        </View>
        <Txt variant="caption" tone="onTileMuted" num>
          <Txt variant="captionStrong" tone="onTile" num>
            {format(value)}
          </Txt>{" "}
          / {format(target)} {unit}
        </Txt>
      </View>
      <Meter value={value} max={target} color={color} onTile height={12} />
    </View>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.quick,
        { backgroundColor: c.surface, borderColor: c.hairline },
        pressed && { transform: [{ scale: 0.95 }] },
      ]}
    >
      <Ionicons name={icon} size={18} color={c.primary} />
      <Txt variant="caption" tone="primary">
        {label}
      </Txt>
    </Pressable>
  );
}

export default function Today() {
  const { c } = useTheme();
  const { isWide, width } = useLayout();
  const [account, setAccount] = useState(false);
  const today = todayKey();

  const name = useStore((s) => s.profile.name);
  const targets = useStore((s) => s.targets);
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const daySources = useStore((s) => s.daySources);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const goalWeight = useStore((s) => s.profile.goalWeight);
  const activeWorkout = useStore((s) => s.activeWorkout);
  const addWater = useStore((s) => s.addWater);

  const [quick, setQuick] = useState<QuickKind | null>(null);

  const todayMeals = useMemo(() => meals.filter((m) => m.date === today), [meals, today]);
  const totals = useMemo(() => dayTotals(todayMeals), [todayMeals]);
  const day = days[today] ?? {};
  // e.g. "Steps and sleep from Samsung Health" when today's numbers were imported.
  const importedNote = (() => {
    const src = daySources[today] ?? {};
    const names: Record<string, string> = { steps: "steps", sleepHours: "sleep", activeMinutes: "exercise", waterMl: "water" };
    const by = new Map<string, string[]>();
    for (const [f, app] of Object.entries(src)) if (app) by.set(app, [...(by.get(app) ?? []), names[f] ?? f]);
    return [...by.entries()]
      .map(([app, fs]) => `${fs.join(", ").replace(/, ([^,]*)$/, " and $1")} from ${app}`)
      .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
      .join(". ");
  })();
  const remaining = targets.kcal - totals.kcal;

  const logs = { meals, days, workouts, weights, targets };
  const rings = dayRings(today, logs);
  const closed = ringsClosed(rings);
  const ringsHeadline = closed === 3 ? "All rings closed today" : closed > 0 ? `${closed} of 3 rings closed` : "Today’s rings";

  const week = lastNDays(7);
  const weekWorkouts = useMemo(() => workouts.filter((w) => week.includes(w.date)), [workouts, week]);
  const volumeByDay = week.map((k) => ({
    key: k,
    label: shortDay(k),
    value: weekWorkouts.filter((w) => w.date === k).reduce((a, w) => a + w.volume, 0),
  }));
  const sleepByDay = week.map((k) => ({ key: k, label: shortDay(k), value: days[k]?.sleepHours ?? 0 }));
  const weekRings = week.map((k) => ({ key: k, rings: dayRings(k, logs) }));
  const ringSize = isWide ? 196 : Math.min(200, Math.round((width - 48) * 0.6));

  const loggedStreak = useMemo(() => {
    const keys = lastNDays(120);
    const mealDays = new Set(meals.map((m) => m.date));
    const workoutDays = new Set(workouts.map((w) => w.date));
    return streak(keys, (k) => mealDays.has(k) || workoutDays.has(k) || !!days[k]?.waterMl || !!days[k]?.steps);
  }, [meals, workouts, days]);

  const recentWeights = weights.slice(-30);
  const latestWeight = weights[weights.length - 1]?.kg;
  const firstWeight = weights[0]?.kg;
  const weightChange = latestWeight && firstWeight ? latestWeight - firstWeight : 0;

  return (
    <Screen
      title={`${greeting()}, ${name}`}
      subtitle={longDate()}
      action={
        // Phones have no sidebar, so the account lives on the avatar here.
        isWide ? undefined : (
          <Pressable onPress={() => setAccount(true)} accessibilityRole="button" accessibilityLabel="Account and settings" hitSlop={8} style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <Avatar size={36} />
          </Pressable>
        )
      }
    >
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
      <View style={{ gap: SPACE.stack }}>
        {/* ── Your day: the one feature tile on this screen ── */}
        <View style={[styles.hero, { backgroundColor: c.tile }, isWide && styles.heroWide]}>
          {/* Rings */}
          {isWide ? (
            <View style={[styles.ringsBlock, { flex: 1 }]}>
              <Rings rings={rings} size={ringSize} label="Today’s rings" />
              <View style={{ flex: 1, gap: SPACE.sm }}>
                <Txt variant="captionStrong" tone="onTileMuted">
                  {ringsHeadline}
                </Txt>
                <RingLegend rings={rings} onTile />
                {importedNote ? (
                  <Txt variant="footnote" tone="onTileMuted">
                    {importedNote}
                  </Txt>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={{ gap: SPACE.md }}>
              <Txt variant="captionStrong" tone="onTileMuted">
                {ringsHeadline}
              </Txt>
              <View style={{ alignItems: "center" }}>
                <Rings rings={rings} size={ringSize} label="Today’s rings" />
              </View>
              <RingLegend rings={rings} onTile columns />
              {importedNote ? (
                <Txt variant="footnote" tone="onTileMuted" center>
                  {importedNote}
                </Txt>
              ) : null}
            </View>
          )}

          <View style={[styles.heroDivider, { backgroundColor: c.trackOnTile }, isWide && styles.heroDividerWide]} />

          {/* Calories + meters */}
          <View style={[{ gap: SPACE.md }, isWide && { flex: 0.9 }]}>
            <View>
              <Txt variant="captionStrong" tone="onTileMuted">
                {remaining >= 0 ? "Calories left today" : "Over today’s calories by"}
              </Txt>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                <Txt variant="display" tone="onTile" num>
                  {formatNumber(Math.abs(remaining))}
                </Txt>
                <Txt variant="lead" tone="onTileMuted">
                  kcal
                </Txt>
              </View>
              <Txt variant="caption" tone="onTileMuted" style={{ marginTop: 2 }}>
                {todayMeals.length === 0
                  ? "Nothing logged yet. Describe your first meal in Eat."
                  : `${formatNumber(totals.kcal)} eaten across ${todayMeals.length} ${todayMeals.length === 1 ? "entry" : "entries"}${loggedStreak > 1 ? `. ${loggedStreak}-day logging streak.` : "."}`}
              </Txt>
            </View>
            <MeterRow label="Food" value={totals.kcal} target={targets.kcal} unit="kcal" color={DATA.calories} />
            <MeterRow
              label="Water"
              value={(day.waterMl ?? 0) / 1000}
              target={targets.waterMl / 1000}
              unit="L"
              color={DATA.water}
              format={(n) => formatNumber(n, 2)}
            />
            <MeterRow
              label="Sleep"
              value={day.sleepHours ?? 0}
              target={targets.sleepHours}
              unit="h"
              color={DATA.sleep}
              format={(n) => formatNumber(n, 2)}
            />
          </View>
        </View>

        {/* ── Quick actions ── */}
        <View style={styles.quickRow}>
          <QuickAction icon="water-outline" label="Add 250 ml water" onPress={() => addWater(250)} />
          <QuickAction icon="add-circle-outline" label="Log a meal" onPress={() => router.navigate("/food")} />
          <QuickAction
            icon="barbell-outline"
            label={activeWorkout ? "Resume workout" : "Start workout"}
            onPress={() => router.navigate("/train")}
          />
          <QuickAction icon="footsteps-outline" label="Log steps" onPress={() => setQuick("steps")} />
          <QuickAction icon="bicycle-outline" label="Log activity" onPress={() => setQuick("active")} />
          <QuickAction icon="moon-outline" label="Log sleep" onPress={() => setQuick("sleep")} />
          <QuickAction icon="scale-outline" label="Log weight" onPress={() => setQuick("weight")} />
          <QuickAction icon="beaker-outline" label="Other amount of water" onPress={() => setQuick("water")} />
        </View>

        <Grid>
          {/* ── Rings this week ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Rings this week"
                detail={`${weekRings.filter((d) => ringsClosed(d.rings) === 3).length} of 7 days with all three closed`}
                action={<Button label="Trends" variant="plain" onPress={() => router.navigate("/trends")} />}
              />
              <View style={styles.weekRings}>
                {weekRings.map((d) => (
                  <View key={d.key} style={{ alignItems: "center", gap: 6, flex: 1 }}>
                    <Rings rings={d.rings} size={isWide ? 44 : 38} label={d.key} />
                    <Txt variant="footnote" tone={d.key === today ? "ink" : "subtle"}>
                      {shortDay(d.key)}
                    </Txt>
                  </View>
                ))}
              </View>
            </Card>
          </Cell>

          {/* ── Training ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Training"
                detail={
                  weekWorkouts.length
                    ? `${weekWorkouts.length} ${weekWorkouts.length === 1 ? "workout" : "workouts"} in the last 7 days`
                    : "No workouts in the last 7 days"
                }
              />
              <BarChart data={volumeByDay} color={DATA.training} format={(v) => `${formatNumber(v)} kg lifted`} />
            </Card>
          </Cell>

          {/* ── Meals ── */}
          <Cell>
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
                    const kcal = list.reduce((a, m) => a + m.kcal, 0);
                    return (
                      <View key={type} style={styles.mealRow}>
                        <View style={{ flex: 1 }}>
                          <Txt variant="bodyStrong" style={{ textTransform: "capitalize" }}>
                            {type}
                          </Txt>
                          <Txt variant="caption" tone="muted" numberOfLines={1}>
                            {list.map((m) => m.name).join(", ")}
                          </Txt>
                        </View>
                        <Txt variant="bodyStrong" num>
                          {formatNumber(kcal)}
                          <Txt variant="caption" tone="muted">
                            {" "}
                            kcal
                          </Txt>
                        </Txt>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>
          </Cell>

          {/* ── Sleep ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Sleep"
                detail={day.sleepHours ? `${formatNumber(day.sleepHours, 2)} hours last night` : "Not logged for last night"}
                action={<Button label={day.sleepHours ? "Edit" : "Log"} variant="plain" onPress={() => setQuick("sleep")} />}
              />
              <BarChart data={sleepByDay} color={DATA.sleep} goal={targets.sleepHours} format={(v) => `${formatNumber(v, 2)} h`} height={110} />
            </Card>
          </Cell>

          {/* ── Weight ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Weight"
                detail={
                  latestWeight
                    ? weights.length > 1
                      ? `${weightChange <= 0 ? "Down" : "Up"} ${formatNumber(Math.abs(weightChange), 1)} kg since you started`
                      : `Goal ${formatNumber(goalWeight, 1)} kg`
                    : "Add your first weigh-in"
                }
                action={<Button label="Log" variant="plain" onPress={() => setQuick("weight")} />}
              />
              {latestWeight ? (
                <View style={{ gap: SPACE.sm }}>
                  <Stat value={formatNumber(latestWeight, 1)} unit="kg" label="Latest" color={DATA.weight} />
                  <LineChart points={recentWeights.map((w) => w.kg)} color={DATA.weight} goal={goalWeight} height={96} />
                </View>
              ) : null}
            </Card>
          </Cell>
        </Grid>
      </View>
      <QuickLog kind={quick} onClose={() => setQuick(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: RADIUS.xl, padding: SPACE.lg, gap: SPACE.lg },
  heroWide: { flexDirection: "row", padding: SPACE.xl, gap: SPACE.xl },
  ringsBlock: { flexDirection: "row", alignItems: "center", gap: SPACE.lg },
  heroDivider: { height: StyleSheet.hairlineWidth },
  heroDividerWide: { height: "auto", width: StyleSheet.hairlineWidth },
  weekRings: { flexDirection: "row", justifyContent: "space-between", gap: 4 },
  meterHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  meterLabel: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  quickRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  quick: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  mealRow: { flexDirection: "row", alignItems: "center", gap: 12 },
});
