// First run: three short screens (you, your goal, your plan) and you're in.
// Activity sits on the first screen as a quick choice; weight can be typed in
// kg or lb. Everything here can be changed later in Progress, under Body.
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Field, Meter, Segmented, Stat, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { APP_NAME } from "@/constants/brand";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { formatNumber } from "@/lib/date";
import { ACTIVITY_LEVELS, computeTargets, Sex } from "@/lib/health";
import { useStore } from "@/lib/store";
import { formatWeight, fromKg, toKg, WeightUnit, weightRange } from "@/lib/units";

const TIMELINES = [
  { value: 56, label: "8 weeks" },
  { value: 84, label: "12 weeks" },
  { value: 112, label: "16 weeks" },
  { value: 168, label: "24 weeks" },
];

const num = (s: string) => {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export default function Onboarding() {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  const name = useStore((s) => s.profile.name);
  const complete = useStore((s) => s.completeOnboarding);
  const unit = useStore((s) => s.settings.weightUnit ?? "kg");
  const setSettings = useStore((s) => s.setSettings);

  const [step, setStep] = useState(0);
  const [sex, setSex] = useState<Sex>("male");
  const [age, setAge] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [goal, setGoal] = useState("");
  const [days, setDays] = useState(84);
  const [activity, setActivity] = useState(1.55);
  const [error, setError] = useState("");

  const profile = useMemo(
    () => ({
      name,
      sex,
      age: Math.round(num(age)),
      height: num(height),
      weight: toKg(num(weight), unit),
      goalWeight: toKg(num(goal) || num(weight), unit),
      goalDays: days,
      activityLevel: activity,
    }),
    [name, sex, age, height, weight, goal, days, activity, unit],
  );
  const plan = useMemo(() => computeTargets(profile), [profile]);

  const steps = ["About you", "Your goal", "Your daily plan"];
  const range = weightRange(unit);

  // Switching kg/lb converts what's already typed.
  const switchUnit = (u: WeightUnit) => {
    if (u === unit) return;
    const conv = (v: string) => (num(v) ? String(Math.round(fromKg(toKg(num(v), unit), u) * 10) / 10) : v);
    setWeight(conv(weight));
    setGoal(conv(goal));
    setSettings({ weightUnit: u });
  };

  const next = () => {
    setError("");
    if (step === 0) {
      if (profile.age < 13 || profile.age > 100) return setError("Enter an age between 13 and 100.");
      if (profile.height < 120 || profile.height > 230) return setError("Enter your height in centimetres, e.g. 175.");
    }
    if (step === 1) {
      const inRange = (v: string) => num(v) >= range.min && num(v) <= range.max;
      if (!inRange(weight)) return setError(`Enter your weight in ${unit === "lb" ? "pounds, e.g. 160" : "kilograms, e.g. 72.5"}.`);
      if (goal && !inRange(goal)) return setError(`Enter a goal weight between ${range.min} and ${range.max} ${unit}.`);
    }
    if (step < steps.length - 1) setStep(step + 1);
    else complete(profile);
  };

  const change = profile.goalWeight - profile.weight;
  const goalSummary =
    Math.abs(change) < 0.5
      ? "Maintain your weight"
      : `${change < 0 ? "Lose" : "Gain"} ${formatWeight(Math.abs(change), unit)} in ${days / 7} weeks`;
  const level = ACTIVITY_LEVELS.find((a) => a.value === activity);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + SPACE.xl, paddingBottom: SPACE.xl, paddingHorizontal: 20, flexGrow: 1 }}
      >
        <View style={[styles.column, isWide && { paddingTop: SPACE.xl }]}>
          <Txt variant="captionStrong" tone="muted">
            Step {step + 1} of {steps.length}
          </Txt>
          <View style={{ marginTop: 8, marginBottom: SPACE.xl }}>
            <Meter value={step + 1} max={steps.length} color={c.ink} height={4} />
          </View>

          <Txt variant="display" accessibilityRole="header">
            {step === 0 ? `Hi ${name}. Let’s set up your plan.` : steps[step]}
          </Txt>

          {step === 0 && (
            <View style={styles.body}>
              <Txt tone="muted">These are used to estimate how many calories your body burns.</Txt>
              <View style={{ gap: 6 }}>
                <Txt variant="captionStrong" tone="muted">
                  Sex
                </Txt>
                <Segmented
                  value={sex}
                  onChange={setSex}
                  options={[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                  ]}
                />
              </View>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="28" unit="years" autoFocus />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Height" value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="175" unit="cm" />
                </View>
              </View>
              <View style={{ gap: 6 }}>
                <Txt variant="captionStrong" tone="muted">
                  How active are you?
                </Txt>
                <View style={styles.chips} accessibilityRole="radiogroup">
                  {ACTIVITY_LEVELS.map((a) => {
                    const on = a.value === activity;
                    return (
                      <Pressable
                        key={a.value}
                        onPress={() => setActivity(a.value)}
                        accessibilityRole="radio"
                        accessibilityLabel={`${a.label}. ${a.hint}`}
                        accessibilityState={{ checked: on }} aria-checked={on}
                        style={({ pressed }) => [
                          styles.chip,
                          { backgroundColor: on ? `${c.primaryFocus}26` : c.raised, borderColor: on ? c.primaryFocus : c.hairline },
                          pressed && { transform: [{ scale: 0.96 }] },
                        ]}
                      >
                        <Txt variant="captionStrong" tone={on ? "primary" : "ink"}>
                          {a.label}
                        </Txt>
                      </Pressable>
                    );
                  })}
                </View>
                {level && (
                  <Txt variant="caption" tone="muted">
                    {level.hint}
                  </Txt>
                )}
              </View>
            </View>
          )}

          {step === 1 && (
            <View style={styles.body}>
              <View style={{ gap: 6 }}>
                <Txt variant="captionStrong" tone="muted">
                  Weigh in
                </Txt>
                <Segmented
                  value={unit}
                  onChange={switchUnit}
                  options={[
                    { value: "kg", label: "Kilograms" },
                    { value: "lb", label: "Pounds" },
                  ]}
                />
              </View>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Field label="Weight now" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={unit === "lb" ? "172" : "78"} unit={unit} autoFocus />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Goal weight" value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder={unit === "lb" ? "160" : "72"} unit={unit} hint="Leave empty to maintain" />
                </View>
              </View>
              <View style={{ gap: 6 }}>
                <Txt variant="captionStrong" tone="muted">
                  Timeline
                </Txt>
                <Segmented value={days} onChange={setDays} options={TIMELINES} />
              </View>
              {profile.weight > 0 && (
                <Txt variant="bodyStrong" accessibilityLiveRegion="polite">
                  {goalSummary}
                </Txt>
              )}
            </View>
          )}

          {step === 2 && (
            <View style={styles.body}>
              <Txt tone="muted">
                {goalSummary}. Your body burns about {formatNumber(plan.tdee)} kcal a day, so this plan
                {plan.dailyDelta < 0 ? ` eats ${formatNumber(-plan.dailyDelta)} kcal below that.` : plan.dailyDelta > 0 ? ` adds ${formatNumber(plan.dailyDelta)} kcal on top.` : " matches it."}{" "}
                You can change any of this later in Progress, under Body.
              </Txt>
              <View style={[styles.plan, { backgroundColor: c.tile }]}>
                <Stat value={formatNumber(plan.kcal)} unit="kcal" label="Calories a day" color={DATA.calories} size="hero" onTile />
                <View style={styles.planGrid}>
                  <Stat value={String(plan.protein)} unit="g" label="Protein" color={DATA.protein} size="metricSm" onTile />
                  <Stat value={formatNumber(plan.waterMl / 1000, 1)} unit="L" label="Water" color={DATA.water} size="metricSm" onTile />
                  <Stat value={formatNumber(plan.steps)} label="Steps" color={DATA.steps} size="metricSm" onTile />
                  <Stat value={String(plan.sleepHours)} unit="h" label="Sleep" color={DATA.sleep} size="metricSm" onTile />
                </View>
              </View>
            </View>
          )}

          {error ? (
            <Txt variant="caption" tone="danger" style={{ marginTop: SPACE.md }} accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}

          <View style={{ flex: 1, minHeight: SPACE.xl }} />
          <View style={styles.actions}>
            {step > 0 && <Button label="Back" variant="pearl" size="lg" onPress={() => setStep(step - 1)} />}
            <Button label={step === steps.length - 1 ? `Start using ${APP_NAME}` : "Continue"} onPress={next} size="lg" style={{ flex: 1 }} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  column: { width: "100%", maxWidth: 560, alignSelf: "center", flex: 1 },
  body: { marginTop: SPACE.lg, gap: SPACE.lg },
  row: { flexDirection: "row", gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: RADIUS.pill, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 },
  plan: { borderRadius: RADIUS.xl, padding: SPACE.lg, gap: SPACE.lg },
  planGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: SPACE.md, columnGap: SPACE.xl },
  actions: { flexDirection: "row", gap: 12, marginTop: SPACE.lg },
});
