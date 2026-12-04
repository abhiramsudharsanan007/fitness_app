// Progress → Body: the body goal. Without one, an invitation to choose a look;
// with one, now → target, the goal weight range and the current phase. The
// sheet walks through the same three steps as first-run setup.
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Card, HelpLink, Meter, SectionTitle, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { tapeHistory } from "@/lib/body";
import { todayKey } from "@/lib/date";
import {
  BodyGoal,
  currentBodyFat,
  estimateBodyFat,
  Experience,
  nearestLevel,
  Pace,
  phaseGoal,
  planPhysique,
} from "@/lib/physique";
import { useStore } from "@/lib/store";
import { useWeightUnit } from "@/lib/units";

import { BodyFigure } from "./BodyFigure";
import { BodyNowPicker, FIGURE_BG, GoalPicker, goalShape, nowShape, PathView } from "./GoalParts";

function useNow() {
  const profile = useStore((s) => s.profile);
  const weights = useStore((s) => s.weights);
  const days = useStore((s) => s.days);
  const physique = useStore((s) => s.health.physique);
  const weight = weights.length ? weights[weights.length - 1].kg : profile.weight;
  const measured = useMemo(() => tapeHistory(days, "bodyFat")?.latest ?? null, [days]);
  const bodyFat = physique
    ? currentBodyFat(physique, weight, measured, todayKey())
    : measured?.value ?? estimateBodyFat(profile.sex, profile.age, weight, profile.height) ?? 25;
  return { profile, weight, bodyFat, physique, measured };
}

export function GoalCard() {
  const { c } = useTheme();
  const u = useWeightUnit();
  const { profile, weight, bodyFat, physique } = useNow();
  const [editing, setEditing] = useState(false);

  const plan = useMemo(
    () =>
      physique
        ? planPhysique({
            sex: profile.sex,
            age: profile.age,
            heightCm: profile.height,
            weightKg: weight,
            bodyFat,
            goal: physique.goal,
            pace: physique.pace,
            experience: physique.experience,
          })
        : null,
    [physique, profile.sex, profile.age, profile.height, weight, bodyFat],
  );

  if (!physique || !plan) {
    return (
      <Card>
        <SectionTitle title="Body goal" />
        <View style={[styles.hero, { backgroundColor: FIGURE_BG }]} accessible={false}>
          {(["lean", "athletic", "muscular"] as BodyGoal[]).map((g) => (
            <BodyFigure key={g} sex={profile.sex} {...goalShape(profile.sex, g)} size={96} glide={false} id={`invite${g}`} />
          ))}
        </View>
        <Txt tone="muted" style={{ marginTop: SPACE.md }}>
          Not sure what to weigh? Choose the look you&apos;re after (lean, athletic, muscular and more) and the app works out a goal
          weight and the steps to get there.
        </Txt>
        <View style={{ flexDirection: "row", marginTop: SPACE.md }}>
          <Button label="Choose a body goal" icon="body-outline" onPress={() => setEditing(true)} />
        </View>
        {editing && <GoalSheet onClose={() => setEditing(false)} />}
      </Card>
    );
  }

  const phase = plan.phases[0];
  const span = Math.abs(phase.toKg - phase.fromKg);
  const start = physique.startKg ?? phase.fromKg;
  // Progress in this phase: from the weight at the start toward its end.
  const done = phase.kind === "maintain" || span < 0.1 ? 1 : Math.min(1, Math.max(0, Math.abs(start - weight) / Math.abs(start - phase.toKg || 1)));
  const range = `${u.fmt(plan.target.low).replace(/\s?(kg|lb)$/, "")}–${u.fmt(plan.target.high)}`;

  return (
    <Card>
      <SectionTitle title="Body goal" action={<Button label="Change" variant="plain" onPress={() => setEditing(true)} />} />
      <View style={[styles.hero, { backgroundColor: FIGURE_BG }]}>
        <View style={styles.side} accessible={false}>
          <BodyFigure sex={profile.sex} {...nowShape(profile.sex, bodyFat, physique.experience)} size={120} id="cardNow" />
          <Txt variant="footnote" color="rgba(255,255,255,0.8)">
            Now ~{Math.round(bodyFat)}%
          </Txt>
        </View>
        <View style={styles.side} accessible={false}>
          <BodyFigure sex={profile.sex} {...goalShape(profile.sex, physique.goal)} size={120} id="cardGoal" />
          <Txt variant="footnote" color="rgba(255,255,255,0.8)">
            {plan.goal.label} {plan.targetBf[0]}–{plan.targetBf[1]}%
          </Txt>
        </View>
      </View>
      <View style={{ gap: 4, marginTop: SPACE.md }}>
        <Txt variant="bodyStrong">
          {plan.goal.label}: about {range}
        </Txt>
        <Txt variant="caption" tone="muted">
          Now: {phase.title.toLowerCase()}
          {phase.kind === "maintain" ? ` around ${u.fmt(weight)}.` : `, ${u.fmt(weight)} → ${u.fmt(phase.toKg)}.`}
          {plan.phases[1] ? ` Then: ${plan.phases[1].title.toLowerCase()}.` : ""}
        </Txt>
      </View>
      {phase.kind !== "maintain" && (
        <View style={{ marginTop: SPACE.sm }}>
          <Meter value={done} max={1} color={c.primary} height={6} label={`${Math.round(done * 100)}% of this phase`} />
        </View>
      )}
      <View style={{ flexDirection: "row", marginTop: SPACE.xs }}>
        <HelpLink topic="goal" />
      </View>
      {editing && <GoalSheet onClose={() => setEditing(false)} />}
    </Card>
  );
}

/** Choose or change the body goal: body now → the look → the path. Saving sets the goal weight for the first phase. */
export function GoalSheet({ onClose }: { onClose: () => void }) {
  const u = useWeightUnit();
  const { profile, weight, bodyFat: bfNow, physique } = useNow();
  const setHealth = useStore((s) => s.setHealth);
  const updateProfile = useStore((s) => s.updateProfile);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number>(nearestLevel(profile.sex, bfNow));
  const [exact, setExact] = useState(true); // keep the precise estimate until a figure is tapped
  const [goal, setGoal] = useState<BodyGoal | null>(physique?.goal ?? null);
  const [pace, setPace] = useState<Pace>(physique?.pace ?? "steady");
  const [experience, setExperience] = useState<Experience>(physique?.experience ?? "new");
  const bodyFat = exact ? bfNow : picked;

  const plan = useMemo(
    () =>
      goal
        ? planPhysique({ sex: profile.sex, age: profile.age, heightCm: profile.height, weightKg: weight, bodyFat, goal, pace, experience })
        : null,
    [goal, profile.sex, profile.age, profile.height, weight, bodyFat, pace, experience],
  );

  const save = () => {
    if (!plan || !goal) return;
    setHealth({
      physique: {
        goal,
        bodyFat: Math.round(bodyFat * 10) / 10,
        bfSource: exact ? physique?.bfSource ?? "estimated" : "picked",
        experience,
        pace,
        setOn: todayKey(),
        startKg: weight,
      },
    });
    updateProfile({ weight, ...phaseGoal(plan.phases[0]) });
    onClose();
  };

  const titles = ["Which looks closest to you now?", "What are you aiming for?", "Your path"];
  const last = step === titles.length - 1;
  return (
    <Sheet
      visible
      onClose={onClose}
      title={titles[step]}
      footer={
        <View style={styles.footer}>
          {step > 0 && <Button label="Back" variant="pearl" onPress={() => setStep(step - 1)} />}
          <Button
            label={last ? "Save goal" : "Continue"}
            disabled={step === 1 && !goal}
            onPress={() => (last ? save() : setStep(step + 1))}
            style={{ flex: 1 }}
          />
        </View>
      }
    >
      {step === 0 && (
        <View style={{ gap: SPACE.md }}>
          <Txt tone="muted">
            {exact ? `We estimate about ${Math.round(bfNow)}% body fat. Tap a figure if another looks closer.` : "Roughly is fine. The numbers are body fat."}
          </Txt>
          <BodyNowPicker
            sex={profile.sex}
            value={picked}
            onChange={(bf) => {
              setPicked(bf);
              setExact(false);
            }}
          />
        </View>
      )}
      {step === 1 && <GoalPicker sex={profile.sex} value={goal} onChange={setGoal} />}
      {step === 2 && plan && (
        <View style={{ gap: SPACE.md }}>
          <PathView
            sex={profile.sex}
            bodyFat={bodyFat}
            plan={plan}
            unit={u.unit}
            pace={pace}
            onPace={setPace}
            experience={experience}
            onExperience={setExperience}
          />
          <Txt variant="caption" tone="muted">
            Saving sets your goal weight to {u.fmt(phaseGoal(plan.phases[0]).goalWeight)} for this phase and updates your daily
            targets.
          </Txt>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 16,
    paddingVertical: SPACE.md,
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "flex-end",
  },
  side: { alignItems: "center", gap: 4 },
  footer: { flexDirection: "row", gap: 12 },
});
