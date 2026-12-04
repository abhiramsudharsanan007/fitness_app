// Sheets for the health hub: log vitals, manage medicines, edit the Medical ID.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Field, Segmented, Sheet, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { relativeDay, todayKey } from "@/lib/date";
import { BLOOD_GROUPS, GlucoseWhen, Medication, MedicalId } from "@/lib/health-hub";
import { useStore } from "@/lib/store";

const n = (t: string) => {
  const v = parseFloat(t.replace(",", "."));
  return Number.isFinite(v) ? v : undefined;
};
const s = (v: number | undefined) => (v === undefined ? "" : String(v));

/** Blood pressure, resting heart rate, glucose and SpO2 for one day. */
export function VitalsSheet({ visible, onClose, date }: { visible: boolean; onClose: () => void; date?: string }) {
  const key = date ?? todayKey();
  const day = useStore((st) => st.days[key]);
  const updateDay = useStore((st) => st.updateDay);
  const [sys, setSys] = useState("");
  const [dia, setDia] = useState("");
  const [hr, setHr] = useState("");
  const [glucose, setGlucose] = useState("");
  const [when, setWhen] = useState<GlucoseWhen>("fasting");
  const [spo2, setSpo2] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setSys(s(day?.bpSys));
    setDia(s(day?.bpDia));
    setHr(s(day?.restingHr));
    setGlucose(s(day?.glucose));
    setWhen(day?.glucoseWhen ?? "fasting");
    setSpo2(s(day?.spo2));
    setError("");
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const save = () => {
    const bpS = n(sys);
    const bpD = n(dia);
    if ((bpS === undefined) !== (bpD === undefined)) return setError("Enter both blood pressure numbers, like 120 over 80.");
    if (bpS !== undefined && (bpS < 60 || bpS > 260 || bpD! < 30 || bpD! > 160 || bpD! >= bpS)) return setError("That blood pressure doesn't look right. The top number is the bigger one, e.g. 120 / 80.");
    const h = n(hr);
    if (h !== undefined && (h < 25 || h > 220)) return setError("Resting heart rate should be between 25 and 220.");
    const g = n(glucose);
    if (g !== undefined && (g < 20 || g > 600)) return setError("Glucose should be between 20 and 600 mg/dL.");
    const o = n(spo2);
    if (o !== undefined && (o < 50 || o > 100)) return setError("Blood oxygen should be between 50 and 100%.");
    updateDay(key, {
      bpSys: bpS,
      bpDia: bpD,
      restingHr: h === undefined ? undefined : Math.round(h),
      glucose: g === undefined ? undefined : Math.round(g),
      glucoseWhen: g === undefined ? undefined : when,
      spo2: o === undefined ? undefined : Math.round(o),
    });
    onClose();
  };

  if (!visible) return null;
  return (
    <Sheet visible onClose={onClose} title={key === todayKey() ? "Log vitals" : `Vitals, ${relativeDay(key)}`} footer={<Button label="Save" full size="lg" onPress={save} />}>
      <Txt variant="caption" tone="muted">
        Fill in what you measured; leave the rest empty.
      </Txt>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="Blood pressure, top" value={sys} onChangeText={(t) => (setSys(t), setError(""))} keyboardType="number-pad" placeholder="120" unit="mmHg" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Bottom" value={dia} onChangeText={(t) => (setDia(t), setError(""))} keyboardType="number-pad" placeholder="80" unit="mmHg" />
        </View>
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="Resting heart rate" value={hr} onChangeText={(t) => (setHr(t), setError(""))} keyboardType="number-pad" placeholder="64" unit="bpm" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Blood oxygen" value={spo2} onChangeText={(t) => (setSpo2(t), setError(""))} keyboardType="number-pad" placeholder="98" unit="%" />
        </View>
      </View>
      <Field label="Blood glucose" value={glucose} onChangeText={(t) => (setGlucose(t), setError(""))} keyboardType="number-pad" placeholder="95" unit="mg/dL" />
      {!!glucose.trim() && (
        <Segmented
          value={when}
          onChange={setWhen}
          options={[
            { value: "fasting", label: "Fasting" },
            { value: "after-meal", label: "After a meal" },
            { value: "random", label: "Other" },
          ]}
        />
      )}
      {error ? (
        <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : null}
    </Sheet>
  );
}

let seq = 0;
const newId = () => `med-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Add and remove medicines and supplements. */
export function MedsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const meds = useStore((st) => st.health.meds);
  const setHealth = useStore((st) => st.setHealth);
  const [name, setName] = useState("");
  const [dose, setDose] = useState("");
  const [when, setWhen] = useState("");

  const add = () => {
    if (!name.trim()) return;
    const m: Medication = { id: newId(), name: name.trim().slice(0, 80), dose: dose.trim() || undefined, when: when.trim() || undefined };
    setHealth({ meds: [...meds, m].slice(0, 40) });
    setName("");
    setDose("");
    setWhen("");
  };

  if (!visible) return null;
  return (
    <Sheet visible onClose={onClose} title="Medicines and supplements" footer={<Button label="Done" full size="lg" variant="secondary" onPress={onClose} />}>
      {meds.length > 0 && (
        <View style={[styles.list, { backgroundColor: c.raised }]}>
          {meds.map((m, i) => (
            <View key={m.id} style={[styles.medRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }]}>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">{m.name}</Txt>
                {(m.dose || m.when) && (
                  <Txt variant="footnote" tone="muted">
                    {[m.dose, m.when].filter(Boolean).join(", ")}
                  </Txt>
                )}
              </View>
              <Pressable onPress={() => setHealth({ meds: meds.filter((x) => x.id !== m.id) })} accessibilityRole="button" accessibilityLabel={`Remove ${m.name}`} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={c.inkSubtle} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <Txt variant="bodyStrong">Add one</Txt>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Vitamin D3, Metformin" returnKeyType="next" />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="Dose (optional)" value={dose} onChangeText={setDose} placeholder="1000 IU" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="When (optional)" value={when} onChangeText={setWhen} placeholder="After breakfast" returnKeyType="done" onSubmitEditing={add} />
        </View>
      </View>
      <Button label="Add" icon="add" onPress={add} disabled={!name.trim()} />
      <Txt variant="footnote" tone="muted">
        Each day you tick what you took. Zenith doesn’t give medical advice; follow your doctor’s instructions.
      </Txt>
    </Sheet>
  );
}

const MEDICAL_FIELDS: { key: keyof MedicalId; label: string; placeholder: string; multiline?: boolean }[] = [
  { key: "allergies", label: "Allergies", placeholder: "e.g. Penicillin, peanuts" },
  { key: "conditions", label: "Medical conditions", placeholder: "e.g. Asthma, type 2 diabetes" },
  { key: "medicines", label: "Regular medicines", placeholder: "e.g. Metformin 500 mg twice a day" },
  { key: "contactName", label: "Emergency contact", placeholder: "Name and relation" },
  { key: "contactPhone", label: "Their phone number", placeholder: "+91 98xxxxxxx" },
  { key: "notes", label: "Anything else", placeholder: "e.g. Pacemaker, organ donor", multiline: true },
];

/** The Medical ID: what someone helping you in an emergency should know. */
export function MedicalIdSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const medical = useStore((st) => st.health.medical);
  const setHealth = useStore((st) => st.setHealth);
  const [draft, setDraft] = useState<MedicalId>({});
  useEffect(() => {
    if (visible) setDraft(medical);
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;
  const save = () => {
    const clean: MedicalId = {};
    for (const [k, v] of Object.entries(draft)) if (typeof v === "string" && v.trim()) clean[k as keyof MedicalId] = v.trim();
    setHealth({ medical: clean });
    onClose();
  };
  return (
    <Sheet visible onClose={onClose} title="Medical ID" footer={<Button label="Save" full size="lg" onPress={save} />}>
      <Txt variant="caption" tone="muted">
        Kept with your data and shown in Progress → Health. It works offline, so it’s there when you need it.
      </Txt>
      <View style={{ gap: 6 }}>
        <Txt variant="captionStrong" tone="muted">
          Blood group
        </Txt>
        <View style={styles.chips}>
          {BLOOD_GROUPS.map((g) => {
            const on = draft.bloodGroup === g;
            return (
              <Pressable
                key={g}
                onPress={() => setDraft({ ...draft, bloodGroup: on ? undefined : g })}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }} aria-checked={on}
                style={[styles.chip, { backgroundColor: on ? `${c.primaryFocus}26` : c.raised, borderColor: on ? c.primaryFocus : c.hairline }]}
              >
                <Txt variant="captionStrong" tone={on ? "primary" : "ink"}>
                  {g}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </View>
      {MEDICAL_FIELDS.map((f) => (
        <Field
          key={f.key}
          label={f.label}
          value={draft[f.key] ?? ""}
          onChangeText={(t) => setDraft({ ...draft, [f.key]: t })}
          placeholder={f.placeholder}
          keyboardType={f.key === "contactPhone" ? "phone-pad" : undefined}
          multiline={f.multiline}
        />
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  list: { borderRadius: RADIUS.lg, paddingHorizontal: SPACE.md },
  medRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: RADIUS.pill, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, minWidth: 52, alignItems: "center" },
});
