// Saved routines ("Push day"): start one in a tap with its planned sets
// filled in. Routines are made from a past workout ("Save as routine").
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Card, ConfirmSheet, Divided, Field, Sheet, Txt } from "@/components/ui";
import { RING, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useNow } from "@/hooks/use-now";
import { nextRoutineRun, type RoutineRule } from "@/lib/routine-rules";
import { dateKey } from "@/lib/date";
import { ExerciseEntry, Routine, useStore } from "@/lib/store";
import { RoutineBuilder } from "./RoutineBuilder";
import { RuleForm, updateRoutineRule } from "./RoutineRules";

const summary = (r: Routine) => {
  const sets = r.exercises.reduce((a, e) => a + e.sets.length, 0);
  return `${r.exercises.length} exercise${r.exercises.length === 1 ? "" : "s"}, ${sets} sets · ${r.exercises.map((e) => e.name).join(", ")}`;
};

export function Routines() {
  const { c } = useTheme();
  const routines = useStore((s) => s.routines);
  const startRoutine = useStore((s) => s.startRoutine);
  const removeRoutine = useStore((s) => s.removeRoutine);
  const rules = useStore((s) => s.settings.routineRules);
  const handled = useStore((s) => s.settings.routineHandled);
  const snoozed = useStore((s) => s.settings.routineSnoozed);
  const now = new Date(useNow(Boolean(rules?.length), 30_000));
  const [schedule, setSchedule] = useState<{ rule: RoutineRule; name: string } | null>(null);
  const [removing, setRemoving] = useState<Routine | null>(null);

  const [builder, setBuilder] = useState<Routine | "new" | null>(null);

  return (
    <Card>
      <View style={{ gap: 2, marginBottom: SPACE.sm }}>
        <Txt variant="tagline">Routines</Txt>
        <Txt variant="caption" tone="muted">
          Create a workout from scratch or save a past workout as a routine.
        </Txt>
      </View>
      <Button label="New workout routine" size="sm" icon="add" variant="secondary" onPress={() => setBuilder("new")} />
      {routines.length > 0 && (
        <Divided>
          {routines.map((r) => {
            const schedules = (rules ?? []).filter((rule) => rule.workoutId === r.id && rule.action === "workout");
            return <View key={r.id} style={{ gap: SPACE.xs, paddingBottom: SPACE.sm }}>
              <View style={styles.row}>
              <Pressable
                onPress={() => startRoutine(r)}
                accessibilityRole="button"
                accessibilityLabel={`Start ${r.name}: ${summary(r)}`}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.main, (pressed || hovered) && { backgroundColor: c.chip }]}
              >
                <View style={[styles.play, { backgroundColor: RING.exercise }]}>
                  <Ionicons name="play" size={14} color="#0a1a2c" />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong" numberOfLines={1}>
                    {r.name}
                  </Txt>
                  <Txt variant="footnote" tone="muted" numberOfLines={1}>
                    {summary(r)}
                  </Txt>
                </View>
              </Pressable>
              <Button label="Edit" accessibilityLabel={`Edit routine ${r.name}`} variant="plain" size="sm" onPress={() => setBuilder(r)} />
              <Pressable onPress={() => setRemoving(r)} accessibilityRole="button" accessibilityLabel={`Delete the routine ${r.name}`} hitSlop={8} style={styles.trash}>
                <Ionicons name="trash-outline" size={17} color={c.inkSubtle} />
              </Pressable>
              </View>
              {schedules.map((rule) => {
                const pending = snoozed?.[rule.id];
                const next = nextRoutineRun(rule, now, handled?.[rule.id], pending?.date === dateKey(now) ? pending.until : undefined);
                return <View key={rule.id} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: SPACE.xs }}>
                  <Txt variant="caption" tone="muted" style={{ flex: 1, minWidth: 126 }}>
                    {next ? `Next run · ${next.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "Schedule paused"}
                  </Txt>
                  <Button label="Edit schedule" variant="plain" size="sm" onPress={() => setSchedule({ rule, name: r.name })} />
                  <Button label={rule.enabled ? "Pause" : "Enable"} variant="secondary" size="sm" onPress={() => updateRoutineRule(rule.id, (old) => ({ ...old, enabled: !old.enabled }))} />
                </View>;
              })}
              {!schedules.length && (rules?.length ?? 0) < 12 && (
                <Button label="Add schedule" variant="plain" size="sm" onPress={() => setSchedule({
                  name: r.name,
                  rule: { id: Date.now().toString(36), name: r.name, days: [now.getDay()], time: "07:00", action: "workout", workoutId: r.id, enabled: true },
                })} />
              )}
            </View>;
          })}
        </Divided>
      )}
      {builder && <RoutineBuilder routine={builder === "new" ? undefined : builder} onClose={() => setBuilder(null)} />}
      {schedule && <RuleForm rule={schedule.rule} fixedWorkout={schedule.name} onClose={() => setSchedule(null)} />}
      <ConfirmSheet
        visible={!!removing}
        title="Delete this routine?"
        body={removing ? `“${removing.name}” and its schedules will be removed. Logged workouts stay in your history.` : ""}
        confirmLabel="Delete routine"
        destructive
        onConfirm={() => {
          if (removing) removeRoutine(removing.id);
          setRemoving(null);
        }}
        onClose={() => setRemoving(null)}
      />
    </Card>
  );
}

/** Asks for a name, then saves the exercises as a routine. */
export function SaveRoutineSheet({ exercises, onClose }: { exercises: ExerciseEntry[] | null; onClose: () => void }) {
  const saveRoutine = useStore((s) => s.saveRoutine);
  // Select the stored list (stable) and derive names; a mapped array in the
  // selector would be new on every render and loop.
  const routines = useStore((s) => s.routines);
  const taken = routines.map((r) => r.name.toLowerCase());
  const [name, setName] = useState("");
  const replaces = taken.includes(name.trim().toLowerCase());

  const close = () => {
    setName("");
    onClose();
  };
  const save = () => {
    if (!exercises || !name.trim()) return;
    saveRoutine(name, exercises);
    close();
  };

  return (
    <Sheet visible={!!exercises} onClose={close} title="Save as routine">
      <View style={{ gap: SPACE.md }}>
        <Txt variant="caption" tone="muted">
          {exercises ? `${exercises.map((e) => e.name).join(", ")}. Each set keeps its weight and reps as your target.` : ""}
        </Txt>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Push day" maxLength={40} autoFocus returnKeyType="done" onSubmitEditing={save} />
        {replaces && (
          <Txt variant="footnote" tone="muted">
            This replaces your routine with the same name.
          </Txt>
        )}
        <Button label="Save routine" full size="lg" disabled={!name.trim()} onPress={save} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 14 },
  play: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  trash: { padding: 10 },
});
