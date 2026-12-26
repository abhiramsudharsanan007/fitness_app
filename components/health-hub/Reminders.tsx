// Reminders (Progress → Health): morning check-in, medicines, bedtime and
// water, each a switch with its time. Scheduled by lib/reminders(.web).ts.
import { useState } from "react";
import { StyleSheet, Switch, TextInput, View } from "react-native";

import { Card, Txt } from "@/components/ui";
import { font, RADIUS, SPACE, TYPE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { inputText } from "@/lib/input-text";
import { parseTime } from "@/lib/date";
import { canRemind, REMINDERS_NOTE } from "@/lib/reminders";
import { Reminders, useStore } from "@/lib/store";
import { Head } from "./Cards";

type TimedKey = "checkin" | "meds" | "bedtime";
const ROWS: { key: TimedKey | "water"; label: string; detail: string; time?: string }[] = [
  { key: "checkin", label: "Morning check-in", detail: "Sleep, mood and weight", time: "08:00" },
  { key: "meds", label: "Medicines", detail: "Lists what to take", time: "09:00" },
  { key: "bedtime", label: "Wind down", detail: "Before bed", time: "22:30" },
  { key: "water", label: "Water", detail: "Every 2 hours, 10:00 to 20:00" },
];

function TimeBox({ value, onChange, label }: { value: string; onChange: (t: string) => void; label: string }) {
  const { c } = useTheme();
  const [draft, setDraft] = useState(value);
  const [bad, setBad] = useState(false);
  return (
    <TextInput
      value={draft}
      onChangeText={(t) => (setDraft(t), setBad(false))}
      onBlur={() => {
        const t = parseTime(draft);
        if (t) {
          setDraft(t);
          onChange(t);
        } else setBad(true);
      }}
      accessibilityLabel={`${label} time`}
      keyboardType="numbers-and-punctuation"
      maxLength={5}
      style={inputText(TYPE.body, font(700), styles.time, { color: c.ink, backgroundColor: c.surface, borderColor: bad ? c.danger : c.hairline })}
    />
  );
}

export function RemindersCard() {
  const { c } = useTheme();
  const reminders = useStore((s) => s.settings.reminders) ?? {};
  const setSettings = useStore((s) => s.setSettings);
  const hasMeds = useStore((s) => s.health.meds.length > 0);
  const demo = useStore((s) => s.demo);
  const [blocked, setBlocked] = useState(false);

  const set = (patch: Partial<Reminders>) => setSettings({ reminders: { ...reminders, ...patch } });
  const toggle = async (key: TimedKey | "water", on: boolean, time?: string) => {
    if (on && !(await canRemind(true))) return setBlocked(true);
    setBlocked(false);
    set(key === "water" ? { water: on } : { [key]: on ? time : undefined });
  };

  return (
    <Card style={{ flexGrow: 1 }}>
      <Head icon="notifications" color="#f0b44c" title="Reminders" sub={demo ? "Create an account to turn reminders on." : REMINDERS_NOTE} />
      <View style={[styles.list, { backgroundColor: c.raised }]}>
        {ROWS.map((r, i) => {
          const value = r.key === "water" ? reminders.water : reminders[r.key];
          const on = !!value;
          const off = demo || (r.key === "meds" && !hasMeds);
          return (
            <View key={r.key} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }]}>
              <View style={{ flex: 1 }}>
                <Txt variant="body">{r.label}</Txt>
                <Txt variant="footnote" tone="muted">
                  {r.key === "meds" && !hasMeds ? "Add a medicine first" : r.detail}
                </Txt>
              </View>
              {on && r.key !== "water" && <TimeBox value={value as string} label={r.label} onChange={(t) => set({ [r.key]: t })} />}
              <Switch
                value={on}
                disabled={off}
                accessibilityLabel={`${r.label} reminder`}
                trackColor={{ true: c.primary, false: c.track }}
                thumbColor="#ffffff"
                {...({ activeThumbColor: "#ffffff" } as object)}
                onValueChange={(v) => void toggle(r.key, v, r.time)}
              />
            </View>
          );
        })}
      </View>
      {blocked && (
        <Txt variant="caption" tone="danger" style={{ marginTop: SPACE.sm }} accessibilityLiveRegion="polite">
          Notifications are blocked. Allow them for Zenith in your browser or phone settings, then try again.
        </Txt>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: RADIUS.lg, paddingHorizontal: SPACE.md },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  time: { width: 76, textAlign: "center", borderWidth: 1, borderRadius: RADIUS.md, paddingVertical: 6 },
});
