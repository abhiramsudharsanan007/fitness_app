// First run: four short screens and you're in. You (sex, age, height,
// activity), your body now (weight and the figure that looks closest), the
// look you're aiming for, and your path: the goal weight and phases worked
// out from that (lib/physique.ts). People who already know their goal weight
// can type it instead. Everything can be changed later in Progress → Body.
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Field, Meter, Segmented, Stat, Txt, StatusScrim } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { APP_NAME } from "@/constants/brand";
import { KEYBOARD_BEHAVIOR } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { formatNumber, todayKey } from "@/lib/date";
import { ACTIVITY_LEVELS, computeTargets, isTeen, Sex } from "@/lib/health";
import { useStore } from "@/lib/store";
import { formatWeight, fromKg, toKg, WeightUnit, weightRange } from "@/lib/units";
import { BodyNowPicker, GoalPicker, PathView } from "@/components/goal/GoalParts";
import { BodyGoal, estimateBodyFat, Experience, nearestLevel, Pace, phaseGoal, planPhysique } from "@/lib/physique";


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
  const setHealth = useStore((s) => s.setHealth);

  const [step, setStep] = useState(0);
  const [sex, setSex] = useState<Sex>("male");
  const [age, setAge] = useState("");
  const [focus, setFocus] = useState<"strength" | "movement" | "sleep">("strength");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [goal, setGoal] = useState("");
  const [days, setDays] = useState(84);
  const [activity, setActivity] = useState(1.55);
  // Body goal: the figure picked (body fat %), a typed body fat, the look, pace and training age.
  const [picked, setPicked] = useState<number | null>(null);
  const [knownBf, setKnownBf] = useState("");
  const [mode, setMode] = useState<"body" | "weight">("body");
  const [bodyGoal, setBodyGoal] = useState<BodyGoal | null>(null);
  const [pace, setPace] = useState<Pace>("steady");
  const [experience, setExperience] = useState<Experience>("new");
  const [error, setError] = useState("");

  const ageN = Math.round(num(age));
  const habitSetup = ageN < 20 || ageN > 100;
  const heightN = num(height);
  const weightKg = toKg(num(weight), unit);
  const estimated = estimateBodyFat(sex, ageN, weightKg, heightN);
  const typedBf = num(knownBf);
  const bodyFat = typedBf > 0 ? typedBf : picked ?? estimated ?? 0;
  const bfSource = typedBf > 0 ? "measured" : picked !== null ? "picked" : "estimated";

  const physique = useMemo(
    () =>
      mode === "body" && bodyGoal && weightKg > 0 && bodyFat > 0
        ? planPhysique({ sex, age: ageN, heightCm: heightN, weightKg, bodyFat, goal: bodyGoal, pace, experience })
        : null,
    [mode, bodyGoal, weightKg, bodyFat, sex, ageN, heightN, pace, experience],
  );

  const profile = useMemo(() => {
    const fromBody = physique ? phaseGoal(physique.phases[0]) : null;
    return {
      name,
      sex,
      age: ageN,
      height: heightN,
      weight: weightKg,
      goalWeight: fromBody ? fromBody.goalWeight : toKg(num(goal) || num(weight), unit),
      goalDays: fromBody ? fromBody.goalDays : days,
      activityLevel: activity,
    };
  }, [physique, name, sex, ageN, heightN, weightKg, goal, weight, unit, days, activity]);
  const plan = useMemo(() => computeTargets(profile), [profile]);

  const steps = habitSetup ? ["About you"] : ["About you", "Your body now", "What are you aiming for?", mode === "body" ? "Your path" : "Your daily plan"];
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
    const inRange = (v: string) => num(v) >= range.min && num(v) <= range.max;
    if (step === 0) {
      if (profile.age < 13 || profile.age > 100) return setError("Enter an age between 13 and 100.");
      if (isTeen(profile.age)) {
        setSettings({ focus, autoTarget: false });
        complete({ ...profile, height: 0, weight: 0, goalWeight: 0, goalDays: 0 });
        return;
      }
      if (profile.height < 120 || profile.height > 230) return setError("Enter your height in centimetres, e.g. 175.");
    }
    if (step === 1) {
      if (!inRange(weight)) return setError(`Enter your weight in ${unit === "lb" ? "pounds, e.g. 160" : "kilograms, e.g. 72.5"}.`);
      if (knownBf && !(typedBf >= 3 && typedBf <= 60)) return setError("Enter a body fat between 3 and 60%, or leave it empty.");
    }
    if (step === 2) {
      if (mode === "body" && !bodyGoal) return setError("Choose the look you're aiming for, or set a goal weight instead.");
      if (mode === "weight" && goal && !inRange(goal)) return setError(`Enter a goal weight between ${range.min} and ${range.max} ${unit}.`);
    }
    if (step < steps.length - 1) return setStep(step + 1);
    setSettings({ focus });
    complete(profile);
    if (physique && bodyGoal) {
      setHealth({ physique: { goal: bodyGoal, bodyFat: Math.round(bodyFat * 10) / 10, bfSource, experience, pace, setOn: todayKey(), startKg: weightKg } });
    }
  };

  const change = profile.goalWeight - profile.weight;
  const goalSummary =
    Math.abs(change) < 0.5
      ? "Maintain your weight"
      : `${change < 0 ? "Lose" : "Gain"} ${formatWeight(Math.abs(change), unit)} in ${days / 7} weeks`;
  const level = ACTIVITY_LEVELS.find((a) => a.value === activity);

  return (
    <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={{ flex: 1, backgroundColor: c.canvas }}>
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
              <Txt variant="bodyStrong">What would you like to work on?</Txt>
              <Segmented fill value={focus} onChange={setFocus} options={[
                { value: "strength", label: "Build strength" }, { value: "movement", label: "Move more" }, { value: "sleep", label: "Improve sleep" },
              ]} />
              <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="28" unit="years" autoFocus />
              {!habitSetup && <View style={{ gap: 6 }}>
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
              </View>}
              {!habitSetup && <Field label="Height" value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="175" unit="cm" />}
              {!habitSetup && (
                <Button label="Skip body measurements" variant="plain" onPress={() => {
                  if (profile.age < 20 || profile.age > 100) return setError("Enter an age between 20 and 100.");
                  setSettings({ focus, autoTarget: false });
                  complete({ ...profile, height: 0, weight: 0, goalWeight: 0, goalDays: 0 });
                }} />
              )}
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
              <Field label="Weight now" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={unit === "lb" ? "172" : "78"} unit={unit} autoFocus />
              <View style={{ gap: 6 }}>
                <Txt variant="bodyStrong">Which looks closest to you?</Txt>
                <Txt variant="caption" tone="muted">
                  {picked === null && estimated
                    ? `Not sure? Skip it and we'll estimate about ${estimated}% body fat from your height and weight.`
                    : "Roughly is fine. The numbers are body fat."}
                </Txt>
              </View>
              <BodyNowPicker sex={sex} value={picked ?? (typedBf > 0 ? nearestLevel(sex, typedBf) : null)} onChange={(bf) => { setPicked(bf); setKnownBf(""); }} />
              <Field
                label="Or type your body fat"
                value={knownBf}
                onChangeText={(t) => {
                  setKnownBf(t);
                  if (t) setPicked(null);
                }}
                keyboardType="decimal-pad"
                placeholder="From a smart scale or caliper"
                unit="%"
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.body}>
              {mode === "body" ? (
                <>
                  <Txt tone="muted">Pick a look. We&apos;ll work out the goal weight and the steps to get there.</Txt>
                  <GoalPicker sex={sex} value={bodyGoal} onChange={setBodyGoal} />
                  <Button label="I'd rather set a goal weight" variant="plain" onPress={() => { setMode("weight"); setError(""); }} />
                </>
              ) : (
                <>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Field label="Goal weight" value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder={unit === "lb" ? "160" : "72"} unit={unit} hint="Leave empty to maintain" autoFocus />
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
                  <Button label="Choose a look instead" variant="plain" onPress={() => { setMode("body"); setError(""); }} />
                </>
              )}
            </View>
          )}

          {step === 3 && (
            <View style={styles.body}>
              {physique && bodyGoal ? (
                <PathView
                  sex={sex}
                  bodyFat={bodyFat}
                  plan={physique}
                  unit={unit}
                  pace={pace}
                  onPace={setPace}
                  experience={experience}
                  onExperience={setExperience}
                />
              ) : null}
              <Txt tone="muted">
                {physique ? "For the first phase, your" : `${goalSummary}. Your`} body burns about {formatNumber(plan.tdee)} kcal a day, so this plan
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
      {/* Text scrolling under the phone's clock fades out instead of overlapping it. */}
      {insets.top > 0 ? <StatusScrim height={insets.top} color={c.canvas} /> : null}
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
