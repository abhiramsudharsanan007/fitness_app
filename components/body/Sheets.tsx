// The edit sheets on Body: profile (which also recalculates targets) and
// daily targets.
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Field, Segmented, Sheet, Txt } from "@/components/ui";
import { ACTIVITY_LEVELS, computeTargets, Sex, Targets } from "@/lib/health";
import { Profile, useStore } from "@/lib/store";
import { useWeightUnit, weightRange } from "@/lib/units";

const num = (s: string) => parseFloat(s.replace(",", ".")) || 0;

/** Two fields side by side. */
function Pair({ children }: { children: [React.ReactNode, React.ReactNode] }) {
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}>{children[0]}</View>
      <View style={{ flex: 1 }}>{children[1]}</View>
    </View>
  );
}

export function ProfileSheet({ onClose }: { onClose: () => void }) {
  const p = useStore((s) => s.profile);
  const updateProfile = useStore((s) => s.updateProfile);
  const u = useWeightUnit();
  const [f, setF] = useState({
    name: p.name,
    sex: p.sex,
    age: String(p.age),
    height: String(p.height),
    goalWeight: String(Math.round(u.show(p.goalWeight) * 10) / 10),
    weeks: String(Math.round(p.goalDays / 7)),
    activityLevel: p.activityLevel,
  });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const valid = f.name.trim() && num(f.age) >= 13 && num(f.height) >= 120 && num(f.goalWeight) >= weightRange(u.unit).min && num(f.weeks) >= 1;

  const save = () => {
    const next: Partial<Profile> = {
      name: f.name.trim(),
      sex: f.sex as Sex,
      age: Math.round(num(f.age)),
      height: num(f.height),
      goalWeight: u.toKg(num(f.goalWeight)),
      goalDays: Math.round(num(f.weeks) * 7),
      activityLevel: f.activityLevel,
    };
    updateProfile(next);
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title="Edit profile" footer={<Button label="Save and update targets" full size="lg" disabled={!valid} onPress={save} />}>
      <Field label="Name" value={f.name} onChangeText={(v) => set({ name: v })} />
      <Segmented
        value={f.sex}
        onChange={(v) => set({ sex: v })}
        options={[
          { value: "male", label: "Male" },
          { value: "female", label: "Female" },
        ]}
      />
      <Pair>
        <Field label="Age" unit="years" keyboardType="number-pad" value={f.age} onChangeText={(v) => set({ age: v })} />
        <Field label="Height" unit="cm" keyboardType="decimal-pad" value={f.height} onChangeText={(v) => set({ height: v })} />
      </Pair>
      <Pair>
        <Field label="Goal weight" unit={u.unit} keyboardType="decimal-pad" value={f.goalWeight} onChangeText={(v) => set({ goalWeight: v })} />
        <Field label="Timeline" unit="weeks" keyboardType="number-pad" value={f.weeks} onChangeText={(v) => set({ weeks: v })} />
      </Pair>
      <View style={{ gap: 6 }}>
        <Txt variant="captionStrong" tone="muted">
          Activity
        </Txt>
        <Segmented value={f.activityLevel} onChange={(v) => set({ activityLevel: v })} options={ACTIVITY_LEVELS.map((a) => ({ value: a.value, label: a.label }))} />
      </View>
    </Sheet>
  );
}

const TARGET_FIELDS = [
  { k: "kcal", label: "Calories", unit: "kcal" },
  { k: "protein", label: "Protein", unit: "g" },
  { k: "carbs", label: "Carbs", unit: "g" },
  { k: "fat", label: "Fat", unit: "g" },
  { k: "waterMl", label: "Water", unit: "ml" },
  { k: "steps", label: "Steps", unit: "steps" },
  { k: "sleepHours", label: "Sleep", unit: "h" },
] as const;
type TargetKey = (typeof TARGET_FIELDS)[number]["k"];

const asForm = (t: Targets) => Object.fromEntries(TARGET_FIELDS.map(({ k }) => [k, String(t[k])])) as Record<TargetKey, string>;

export function TargetsSheet({ onClose }: { onClose: () => void }) {
  const targets = useStore((s) => s.targets);
  const profile = useStore((s) => s.profile);
  const setTargets = useStore((s) => s.setTargets);
  const [f, setF] = useState(() => asForm(targets));

  const save = () => {
    const out: Partial<Targets> = {};
    for (const { k } of TARGET_FIELDS) {
      const v = num(f[k]);
      if (v > 0) out[k] = v;
    }
    setTargets(out);
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Daily targets"
      footer={
        <>
          <Button label="Save targets" full size="lg" onPress={save} />
          <Button label="Use recommended values" variant="plain" onPress={() => setF(asForm(computeTargets(profile)))} style={{ alignSelf: "center" }} />
        </>
      }
    >
      <View style={styles.grid}>
        {TARGET_FIELDS.map(({ k, label, unit }) => (
          <View key={k} style={{ flexBasis: "46%", flexGrow: 1 }}>
            <Field label={label} unit={unit} keyboardType="decimal-pad" value={f[k]} onChangeText={(v) => setF({ ...f, [k]: v })} />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});
