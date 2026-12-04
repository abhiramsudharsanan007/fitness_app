// "Your real maintenance": adaptive calories measured from the user's own logs,
// whether the weight trend is on pace for the goal, and an optional weekly
// self-update (lib/target-auto.ts).
import { useMemo } from "react";
import { StyleSheet, Switch, View } from "react-native";

import { Button, Card, IconBadge, Meter, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { adaptiveMaintenance, MAX_AUTO_STEP, paceNote } from "@/lib/adaptive";
import { formatNumber, relativeDay } from "@/lib/date";
import { maybeUpdateTarget } from "@/lib/target-auto";
import { useStore } from "@/lib/store";
import { useWeightUnit } from "@/lib/units";

export function SmartTarget() {
  const { c } = useTheme();
  const meals = useStore((s) => s.meals);
  const weights = useStore((s) => s.weights);
  const profile = useStore((s) => s.profile);
  const targets = useStore((s) => s.targets);
  const setMeasuredTdee = useStore((s) => s.setMeasuredTdee);
  const auto = useStore((s) => !!s.settings.autoTarget);
  const autoOn = useStore((s) => s.settings.autoTargetOn);
  const setSettings = useStore((s) => s.setSettings);
  const demo = useStore((s) => s.demo);
  const u = useWeightUnit();

  const a = useMemo(() => adaptiveMaintenance(meals, weights, profile), [meals, weights, profile]);
  const active = targets.measuredTdee !== undefined;

  return (
    <Card>
      <View style={styles.head}>
        <IconBadge icon="pulse" color={DATA.calories} />
        <View style={{ flex: 1 }}>
          <Txt variant="tagline">Smart calorie target</Txt>
          <Txt variant="caption" tone="muted">
            Your maintenance measured from what you ate and how your weight moved. No AI, just your numbers.
          </Txt>
        </View>
      </View>

      {!a.ready ? (
        <View style={{ gap: SPACE.md }}>
          <Txt variant="body">{a.message}</Txt>
          <View style={{ gap: 10 }}>
            <View style={{ gap: 4 }}>
              <Txt variant="footnote" tone="muted" num>
                Complete food days: {a.foodDays} of 10
              </Txt>
              <Meter value={a.foodDays} max={10} color={DATA.calories} height={6} />
              <Txt variant="footnote" tone="subtle">
                A day counts from 800 kcal logged, so half-logged days don&apos;t pull the average down. Today counts from tomorrow.
              </Txt>
            </View>
            <View style={{ gap: 4 }}>
              <Txt variant="footnote" tone="muted" num>
                Weigh-ins: {a.weighIns} of 3
              </Txt>
              <Meter value={a.weighIns} max={3} color={DATA.weight} height={6} />
            </View>
          </View>
        </View>
      ) : (
        <View style={{ gap: SPACE.md }}>
          <View style={{ gap: 4 }}>
            <Txt variant="captionStrong" tone="muted">
              Measured maintenance
            </Txt>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
              <Txt variant="display" num>
                {formatNumber(a.tdee)}
              </Txt>
              <Txt variant="lead" tone="muted">
                kcal a day
              </Txt>
            </View>
            <Txt variant="caption" tone="muted" num>
              {Math.abs(a.tdee - a.formulaTdee) < 50
                ? `Matches the formula estimate of ${formatNumber(a.formulaTdee)} kcal.`
                : `The formula estimate was ${formatNumber(a.formulaTdee)} kcal, so you burn ${formatNumber(Math.abs(a.tdee - a.formulaTdee))} kcal ${a.tdee > a.formulaTdee ? "more" : "less"} than it assumed.`}
            </Txt>
          </View>
          <Txt variant="caption" tone="muted" num>
            Based on {a.foodDays} logged days averaging {formatNumber(a.avgIntake)} kcal and {a.weighIns} weigh-ins trending{" "}
            {a.weeklyChange <= 0 ? "down" : "up"} {u.fmt(Math.abs(a.weeklyChange), 2)} a week. Confidence: {a.confidence}.
          </Txt>
          <Txt variant="captionStrong" num>
            {paceNote(a.weeklyChange, a.plannedWeekly, (kg) => u.fmt(kg, 2))}
          </Txt>
          <View style={[styles.suggest, { backgroundColor: c.raised }]}>
            <View style={{ flex: 1 }}>
              <Txt variant="captionStrong" tone="muted">
                {active ? "Your target now uses this" : "Suggested daily target for your goal"}
              </Txt>
              <Txt variant="metricSm" num>
                {formatNumber(a.suggestedKcal)} kcal
              </Txt>
              {!active && (
                <Txt variant="footnote" tone="muted" num>
                  Currently {formatNumber(targets.kcal)} kcal
                </Txt>
              )}
            </View>
            {active ? (
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <Button label="Update" size="sm" variant="secondary" onPress={() => setMeasuredTdee(a.tdee)} />
                <Button label="Use formula" size="sm" variant="plain" onPress={() => setMeasuredTdee(undefined)} />
              </View>
            ) : (
              <Button label="Use this target" size="sm" onPress={() => setMeasuredTdee(a.tdee)} />
            )}
          </View>
          <View style={styles.autoRow}>
            <View style={{ flex: 1 }}>
              <Txt variant="body">Update weekly by itself</Txt>
              <Txt variant="footnote" tone="muted" num>
                {demo
                  ? "Available with an account."
                  : auto && autoOn
                    ? `Last updated ${relativeDay(autoOn).toLowerCase()}. Moves at most ${MAX_AUTO_STEP} kcal a week.`
                    : `Re-measures once a week and moves at most ${MAX_AUTO_STEP} kcal at a time.`}
              </Txt>
            </View>
            <Switch
              value={auto}
              disabled={demo}
              accessibilityLabel="Update the calorie target weekly by itself"
              trackColor={{ true: c.primary, false: c.track }}
              thumbColor="#ffffff"
              {...({ activeThumbColor: "#ffffff" } as object)}
              onValueChange={(on) => {
                setSettings({ autoTarget: on, autoTargetOn: undefined });
                if (on) maybeUpdateTarget();
              }}
            />
          </View>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: 12, alignItems: "flex-start", marginBottom: SPACE.md },
  autoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  suggest: { flexDirection: "row", alignItems: "center", gap: 12, padding: SPACE.md, borderRadius: RADIUS.lg },
});
