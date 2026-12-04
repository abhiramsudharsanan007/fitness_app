// Saved routines ("Push day"): start one in a tap with its planned sets
// filled in. Routines are made from a past workout ("Save as routine").
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Card, ConfirmSheet, Divided, Field, Sheet, Txt } from "@/components/ui";
import { RING, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { ExerciseEntry, Routine, useStore } from "@/lib/store";

const summary = (r: Routine) => {
  const sets = r.exercises.reduce((a, e) => a + e.sets.length, 0);
  return `${r.exercises.length} exercise${r.exercises.length === 1 ? "" : "s"}, ${sets} sets · ${r.exercises.map((e) => e.name).join(", ")}`;
};

export function Routines() {
  const { c } = useTheme();
  const routines = useStore((s) => s.routines);
  const hasWorkouts = useStore((s) => s.workouts.length > 0);
  const startRoutine = useStore((s) => s.startRoutine);
  const removeRoutine = useStore((s) => s.removeRoutine);
  const [removing, setRemoving] = useState<Routine | null>(null);

  if (!routines.length && !hasWorkouts) return null;

  return (
    <Card>
      <View style={{ gap: 2, marginBottom: SPACE.sm }}>
        <Txt variant="tagline">Routines</Txt>
        <Txt variant="caption" tone="muted">
          {routines.length ? "Start one and its sets are filled in for you." : "Open a past workout below and choose Save as routine to start it again in one tap."}
        </Txt>
      </View>
      {routines.length > 0 && (
        <Divided>
          {routines.map((r) => (
            <View key={r.id} style={styles.row}>
              <Pressable
                onPress={() => startRoutine(r)}
                accessibilityRole="button"
                accessibilityLabel={`Start ${r.name}: ${summary(r)}`}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.main, (pressed || hovered) && { backgroundColor: c.chip }]}
              >
                <View style={[styles.play, { backgroundColor: RING.exercise }]}>
                  <Ionicons name="play" size={14} color="#16122e" />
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
              <Pressable onPress={() => setRemoving(r)} accessibilityRole="button" accessibilityLabel={`Delete the routine ${r.name}`} hitSlop={8} style={styles.trash}>
                <Ionicons name="trash-outline" size={17} color={c.inkSubtle} />
              </Pressable>
            </View>
          ))}
        </Divided>
      )}
      <ConfirmSheet
        visible={!!removing}
        title="Delete this routine?"
        body={removing ? `“${removing.name}” is removed. Workouts you logged with it stay.` : ""}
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
