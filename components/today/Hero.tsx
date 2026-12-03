// The dark tile at the top of Today: rings, calories left, and food, water
// and sleep against their targets.
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { RingLegend, Rings } from "@/components/health/Rings";
import { Dot, Meter, Row, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { dayRings, ringsClosed } from "@/lib/analytics";
import { formatNumber, lastNDays, todayKey } from "@/lib/date";
import { streak } from "@/lib/health";
import { sourcesNote } from "@/lib/importers/notes";
import { dayTotals, useStore } from "@/lib/store";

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
      <Row justify="space-between" align="baseline">
        <Row gap={8}>
          <Dot color={color} />
          <Txt variant="bodyStrong" tone="onTile">
            {label}
          </Txt>
        </Row>
        <Txt variant="caption" tone="onTileMuted" num>
          <Txt variant="captionStrong" tone="onTile" num>
            {format(value)}
          </Txt>{" "}
          / {format(target)} {unit}
        </Txt>
      </Row>
      <Meter value={value} max={target} color={color} onTile height={12} />
    </View>
  );
}

/** Days in a row with anything logged. */
function useLoggingStreak() {
  const meals = useStore((s) => s.meals);
  const workouts = useStore((s) => s.workouts);
  const days = useStore((s) => s.days);
  return useMemo(() => {
    const mealDays = new Set(meals.map((m) => m.date));
    const workoutDays = new Set(workouts.map((w) => w.date));
    return streak(lastNDays(120), (k) => mealDays.has(k) || workoutDays.has(k) || !!days[k]?.waterMl || !!days[k]?.steps);
  }, [meals, workouts, days]);
}

export function DayHero() {
  const { c } = useTheme();
  const { isWide, width } = useLayout();
  const today = todayKey();
  const targets = useStore((s) => s.targets);
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const sources = useStore((s) => s.daySources[today]);
  const loggedStreak = useLoggingStreak();

  const todayMeals = useMemo(() => meals.filter((m) => m.date === today), [meals, today]);
  const totals = useMemo(() => dayTotals(todayMeals), [todayMeals]);
  const day = days[today] ?? {};
  const remaining = targets.kcal - totals.kcal;
  const note = sourcesNote(sources ?? {});

  const rings = dayRings(today, { meals, days, workouts, weights, targets });
  const closed = ringsClosed(rings);
  const headline = closed === 3 ? "All rings closed today" : closed > 0 ? `${closed} of 3 rings closed` : "Today’s rings";
  const ringSize = isWide ? 196 : Math.min(200, Math.round((width - 48) * 0.6));

  const noteText = (centered?: boolean) =>
    note ? (
      <Txt variant="footnote" tone="onTileMuted" center={centered}>
        {note}
      </Txt>
    ) : null;

  return (
    <View style={[styles.hero, { backgroundColor: c.tile }, isWide && styles.heroWide]}>
      {isWide ? (
        <Row gap={SPACE.lg} style={{ flex: 1 }}>
          <Rings rings={rings} size={ringSize} label="Today’s rings" />
          <View style={{ flex: 1, gap: SPACE.sm }}>
            <Txt variant="captionStrong" tone="onTileMuted">
              {headline}
            </Txt>
            <RingLegend rings={rings} onTile />
            {noteText()}
          </View>
        </Row>
      ) : (
        <View style={{ gap: SPACE.md }}>
          <Txt variant="captionStrong" tone="onTileMuted">
            {headline}
          </Txt>
          <View style={{ alignItems: "center" }}>
            <Rings rings={rings} size={ringSize} label="Today’s rings" />
          </View>
          <RingLegend rings={rings} onTile columns />
          {noteText(true)}
        </View>
      )}

      <View style={[styles.divider, { backgroundColor: c.trackOnTile }, isWide && styles.dividerWide]} />

      <View style={[{ gap: SPACE.md }, isWide && { flex: 0.9 }]}>
        <View>
          <Txt variant="captionStrong" tone="onTileMuted">
            {remaining >= 0 ? "Calories left today" : "Over today’s calories by"}
          </Txt>
          <Row gap={8} align="baseline">
            <Txt variant="display" tone="onTile" num>
              {formatNumber(Math.abs(remaining))}
            </Txt>
            <Txt variant="lead" tone="onTileMuted">
              kcal
            </Txt>
          </Row>
          <Txt variant="caption" tone="onTileMuted" style={{ marginTop: 2 }}>
            {todayMeals.length === 0
              ? "Nothing logged yet. Describe your first meal in Eat."
              : `${formatNumber(totals.kcal)} eaten across ${todayMeals.length} ${todayMeals.length === 1 ? "entry" : "entries"}${loggedStreak > 1 ? `. ${loggedStreak}-day logging streak.` : "."}`}
          </Txt>
        </View>
        <MeterRow label="Food" value={totals.kcal} target={targets.kcal} unit="kcal" color={DATA.calories} />
        <MeterRow label="Water" value={(day.waterMl ?? 0) / 1000} target={targets.waterMl / 1000} unit="L" color={DATA.water} format={(n) => formatNumber(n, 2)} />
        <MeterRow label="Sleep" value={day.sleepHours ?? 0} target={targets.sleepHours} unit="h" color={DATA.sleep} format={(n) => formatNumber(n, 2)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: RADIUS.xl, padding: SPACE.lg, gap: SPACE.lg },
  heroWide: { flexDirection: "row", padding: SPACE.xl, gap: SPACE.xl },
  divider: { height: StyleSheet.hairlineWidth },
  dividerWide: { height: "auto", width: StyleSheet.hairlineWidth },
});
