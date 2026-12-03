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
      weight: num(weight),
      goalWeight: num(goal) || num(weight),
      goalDays: days,
      activityLevel: activity,
    }),
    [name, sex, age, height, weight, goal, days, activity],
  );
  const plan = useMemo(() => computeTargets(profile), [profile]);

  const steps = ["About you", "Your goal", "How active are you?", "Your daily plan"];

  const next = () => {
    setError("");
    if (step === 0) {
      if (profile.age < 13 || profile.age > 100) return setError("Enter an age between 13 and 100.");
      if (profile.height < 120 || profile.height > 230) return setError("Enter your height in centimetres, e.g. 175.");
    }
    if (step === 1) {
      if (profile.weight < 30 || profile.weight > 300) return setError("Enter your weight in kilograms, e.g. 72.5.");
      if (goal && (profile.goalWeight < 30 || profile.goalWeight > 300)) return setError("Enter a goal weight in kilograms.");
    }
    if (step < steps.length - 1) setStep(step + 1);
    else complete(profile);
  };

  const change = profile.goalWeight - profile.weight;
  const goalSummary =
    Math.abs(change) < 0.5
      ? "Maintain your weight"
      : `${change < 0 ? "Lose" : "Gain"} ${formatNumber(Math.abs(change), 1)} kg in ${days / 7} weeks`;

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
            </View>
          )}

          {step === 1 && (
            <View style={styles.body}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Field label="Weight now" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="78" unit="kg" autoFocus />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Goal weight" value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder="72" unit="kg" hint="Leave empty to maintain" />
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
            <View style={[styles.body, { gap: 10 }]} accessibilityRole="radiogroup">
              {ACTIVITY_LEVELS.map((a) => {
                const active = a.value === activity;
                return (
                  <Pressable
                    key={a.value}
                    onPress={() => setActivity(a.value)}
                    accessibilityRole="radio"
                    accessibilityLabel={`${a.label}. ${a.hint}`}
                    accessibilityState={{ checked: active }}
                    style={({ pressed }) => [
                      styles.option,
                      { backgroundColor: c.surface, borderColor: active ? c.primaryFocus : c.hairline, borderWidth: active ? 2 : 1, padding: active ? 15 : 16 },
                      pressed && { transform: [{ scale: 0.98 }] },
                    ]}
                  >
                    <Txt variant="bodyStrong">{a.label}</Txt>
                    <Txt variant="caption" tone="muted">
                      {a.hint}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          )}

          {step === 3 && (
            <View style={styles.body}>
              <Txt tone="muted">
                {goalSummary}. Your body burns about {formatNumber(plan.tdee)} kcal a day, so this plan
                {plan.dailyDelta < 0 ? ` eats ${formatNumber(-plan.dailyDelta)} kcal below that.` : plan.dailyDelta > 0 ? ` adds ${formatNumber(plan.dailyDelta)} kcal on top.` : " matches it."}{" "}
                You can change any of this later in Body.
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
  option: { borderRadius: RADIUS.lg, gap: 2 },
  plan: { borderRadius: RADIUS.xl, padding: SPACE.lg, gap: SPACE.lg },
  planGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: SPACE.md, columnGap: SPACE.xl },
  actions: { flexDirection: "row", gap: 12, marginTop: SPACE.lg },
});
