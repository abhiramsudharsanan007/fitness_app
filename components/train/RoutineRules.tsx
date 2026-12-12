import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import type { QuickKind } from "@/components/health/QuickLog";
import { Button, Card, Field, Row, Segmented, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import { dateKey, parseTime } from "@/lib/date";
import { dueRules, type RoutineAction, type RoutineRule } from "@/lib/routine-rules";
import { useStore } from "@/lib/store";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ACTIONS: { value: RoutineAction; label: string }[] = [
  { value: "workout", label: "Workout" }, { value: "checkin", label: "Check-in" }, { value: "food", label: "Food diary" },
];
const EMPTY: RoutineRule[] = [];

export function RuleForm({ rule, onClose, fixedWorkout }: { rule: RoutineRule; onClose: () => void; fixedWorkout?: string }) {
  const [draft, setDraft] = useState(rule);
  const routines = useStore((s) => s.routines);
  const existing = useStore((s) => s.settings.routineRules?.some((item) => item.id === rule.id));
  const edit = (change: Partial<RoutineRule>) => setDraft((old) => ({ ...old, ...change }));
  const time = parseTime(draft.time);
  const valid = draft.name.trim() && time && draft.days.length && (draft.action !== "workout" || routines.some((r) => r.id === draft.workoutId));
  const save = () => {
    if (!valid || !time) return;
    const s = useStore.getState();
    s.setSettings({ routineRules: [...(s.settings.routineRules ?? EMPTY).filter((r) => r.id !== draft.id), { ...draft, name: draft.name.trim(), time }] });
    onClose();
  };
  return (
    <Sheet visible title="Routine rule" onClose={onClose} footer={<Button label="Save rule" full disabled={!valid} onPress={save} />}>
      <Field label="Rule name" value={draft.name} onChangeText={(name) => edit({ name })} maxLength={48} />
      <Txt variant="bodyStrong">If it’s one of these days</Txt>
      <Row gap={SPACE.xs} wrap>{DAYS.map((day, i) => <Button key={day} label={day} size="sm" aria-pressed={draft.days.includes(i)}
        variant={draft.days.includes(i) ? "primary" : "secondary"}
        onPress={() => edit({ days: draft.days.includes(i) ? draft.days.filter((d) => d !== i) : [...draft.days, i] })} />)}</Row>
      <Field label="At this time" value={draft.time} onChangeText={(value) => edit({ time: value })} placeholder="07:00" maxLength={5} />
      <Txt variant="bodyStrong">Then show this shortcut on Today</Txt>
      {!fixedWorkout && <Segmented fill value={draft.action} onChange={(action) => edit({ action })} options={ACTIONS} />}
      {fixedWorkout ? <Txt>{fixedWorkout}</Txt> : draft.action === "workout" && (
        routines.length ? <Segmented scroll value={draft.workoutId ?? ""} onChange={(workoutId) => edit({ workoutId })}
          options={routines.map((routine) => ({ value: routine.id, label: routine.name }))} />
          : <Txt tone="muted">Create a workout routine first, then select it here.</Txt>
      )}
      {fixedWorkout && existing && <Button label="Remove schedule" variant="plain" destructive onPress={() => {
        updateRoutineRule(rule.id, () => null);
        onClose();
      }} />}
    </Sheet>
  );
}

export function updateRoutineRule(id: string, update: (rule: RoutineRule) => RoutineRule | null) {
  const s = useStore.getState();
  s.setSettings({ routineRules: (s.settings.routineRules ?? EMPTY).flatMap((rule) => rule.id === id ? update(rule) ?? [] : rule) });
}

export function RoutineRules() {
  const rules = useStore((s) => s.settings.routineRules ?? EMPTY);
  const setSettings = useStore((s) => s.setSettings);
  const [edit, setEdit] = useState<RoutineRule | null>(null);
  return (
    <Card>
      <View style={{ gap: SPACE.sm }}>
        <Txt variant="tagline">Routine rules</Txt>
        <Txt variant="caption" tone="muted">Pick days and a time. Zenith puts your shortcut on Today when it’s due.</Txt>
        {rules.filter((rule) => rule.action !== "workout").map((rule) => (
          <View key={rule.id} style={{ gap: SPACE.xs }}>
            <Txt variant="bodyStrong">{rule.name}</Txt>
            <Txt variant="caption" tone="muted">{rule.days.slice().sort((a, b) => a - b).map((d) => DAYS[d]).join(", ")} at {rule.time} · {ACTIONS.find((a) => a.value === rule.action)?.label}</Txt>
            <Row gap={SPACE.xs} wrap>
              <Button label={rule.enabled ? "Pause" : "Enable"} size="sm" variant="secondary" onPress={() => setSettings({ routineRules: rules.map((r) => r.id === rule.id ? { ...r, enabled: !r.enabled } : r) })} />
              <Button label="Edit" size="sm" variant="plain" onPress={() => setEdit(rule)} />
              <Button label="Remove" size="sm" variant="plain" onPress={() => setSettings({ routineRules: rules.filter((r) => r.id !== rule.id) })} />
            </Row>
          </View>
        ))}
        {rules.length < 12 && <Button label="Add routine rule" icon="add" onPress={() => setEdit({ id: Date.now().toString(36), name: "", days: [new Date().getDay()], time: "07:00", action: "checkin", enabled: true })} />}
      </View>
      {edit && <RuleForm rule={edit} onClose={() => setEdit(null)} />}
    </Card>
  );
}

export function RoutinePrompt({ onLog }: { onLog: (kind: QuickKind) => void }) {
  const router = useRouter();
  const rules = useStore((s) => s.settings.routineRules ?? EMPTY);
  const handled = useStore((s) => s.settings.routineHandled);
  const snoozed = useStore((s) => s.settings.routineSnoozed);
  const routines = useStore((s) => s.routines);
  const active = useStore((s) => s.activeWorkout);
  const now = new Date(useNow(rules.length > 0, 15_000));
  const day = dateKey(now);
  const rule = dueRules(rules, now).find((r) =>
    handled?.[r.id] !== day && (snoozed?.[r.id]?.date !== day || snoozed[r.id].until <= +now) &&
    (r.action !== "workout" || ((!active || active.routineOccurrence?.id === r.id) && routines.some((w) => w.id === r.workoutId))),
  );
  if (!rule) return null;
  const mark = () => {
    const s = useStore.getState();
    const today = Object.fromEntries(Object.entries(s.settings.routineHandled ?? {}).filter(([, date]) => date === day));
    s.setSettings({ routineHandled: { ...today, [rule.id]: day } });
  };
  return (
    <Card>
      <View style={{ gap: SPACE.sm }}>
        <Txt variant="bodyStrong">{rule.name}</Txt>
        <Row gap={SPACE.sm} wrap>
          <Button label={rule.action === "workout" ? active ? "Resume routine" : "Start routine" : rule.action === "food" ? "Open food diary" : "Open check-in"} onPress={() => {
            if (rule.action === "checkin") onLog("checkin");
            else if (rule.action === "food") router.navigate("/food");
            else {
              const routine = routines.find((r) => r.id === rule.workoutId);
              if (routine) {
                useStore.getState().startRoutine(routine, { id: rule.id, date: day });
                router.navigate("/train");
              }
            }
          }} />
          {rule.action !== "workout" && <Button label="Mark done" variant="secondary" onPress={mark} />}
          <Button label="Snooze 30 min" variant="secondary" onPress={() => {
            const s = useStore.getState();
            const future = Date.now() + 30 * 60_000;
            const next = Object.fromEntries(Object.entries(s.settings.routineSnoozed ?? {}).filter(([, pending]) => pending.date === day && pending.until > Date.now()));
            s.setSettings({ routineSnoozed: { ...next, [rule.id]: { date: day, until: future } } });
          }} />
          <Button label="Skip today" variant="plain" onPress={mark} />
        </Row>
      </View>
    </Card>
  );
}
