import { useState } from "react";
import { View } from "react-native";

import { Button, Field, Row, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useStore, type Routine } from "@/lib/store";
import { ExerciseList } from "./ExerciseList";

type Draft = { name: string; sets: { reps: string; weight: string; timed: boolean }[] };
const firstSet = () => ({ reps: "10", weight: "0", timed: false });
const number = (value: string) => Number(value.trim().replace(",", "."));

export function RoutineBuilder({ routine, onClose }: { routine?: Routine; onClose: () => void }) {
  const [name, setName] = useState(routine?.name ?? "");
  const [exercises, setExercises] = useState<Draft[]>(() => routine?.exercises.map((e) => ({
    name: e.name, sets: e.sets.map((s) => ({ reps: String(s.durationSec ?? s.reps), weight: String(s.weight), timed: s.durationSec !== undefined })),
  })) ?? []);
  const [picking, setPicking] = useState(false);
  const routines = useStore((s) => s.routines);
  const duplicate = routines.some((r) => r.id !== routine?.id && r.name.toLowerCase() === name.trim().toLowerCase());
  const canSave = name.trim() && !duplicate && exercises.length > 0 && exercises.every((e) =>
    e.sets.every((s) => Number.isInteger(number(s.reps)) && number(s.reps) >= 1 && number(s.reps) <= (s.timed ? 7200 : 100) && s.weight.trim() && number(s.weight) >= 0 && number(s.weight) <= 1000),
  );
  const edit = (index: number, change: (row: Draft) => Draft) => setExercises((old) => old.map((row, i) => i === index ? change(row) : row));
  const save = () => {
    if (!canSave) return;
    useStore.getState().saveRoutine(name, exercises.map((e, i) => ({ id: String(i), name: e.name,
      sets: e.sets.map((s) => ({ reps: s.timed ? 0 : number(s.reps), weight: number(s.weight), done: false, ...(s.timed ? { durationSec: number(s.reps) } : {}) })),
    })), routine?.id);
    onClose();
  };
  if (picking) return (
    <Sheet visible title="Choose an exercise" onClose={() => setPicking(false)}>
      <ExerciseList pickLabel="Add to routine" onPick={(exercise) => {
        setExercises((old) => [...old, { name: exercise, sets: [firstSet()] }]);
        setPicking(false);
      }} />
    </Sheet>
  );
  return (
    <Sheet visible title={routine ? "Edit workout routine" : "Build a workout routine"} onClose={onClose}
      footer={<Button label="Save workout routine" full disabled={!canSave} onPress={save} />}>
      <Field label="Routine name" value={name} onChangeText={setName} maxLength={40} error={duplicate ? "That name is already in use." : undefined} />
      {exercises.map((exercise, i) => (
        <View key={i} style={{ gap: SPACE.sm }}>
          <Row gap={SPACE.sm} wrap>
            <Txt variant="bodyStrong" style={{ flex: 1 }}>{exercise.name}</Txt>
            <Button label="Remove exercise" size="sm" variant="plain" onPress={() => setExercises((rows) => rows.filter((_, j) => j !== i))} />
          </Row>
          {exercise.sets.map((set, j) => (
            <Row key={j} gap={SPACE.sm} wrap>
              {(["reps", "weight"] as const).map((key) => (
                <View key={key} style={{ flex: 1, minWidth: 100 }}>
                  <Field label={key === "reps" ? `Set ${j + 1} ${set.timed ? "seconds" : "reps"}` : `Set ${j + 1} weight (kg)`} value={set[key]}
                    keyboardType={key === "reps" ? "number-pad" : "decimal-pad"}
                    onChangeText={(value) => edit(i, (row) => ({ ...row, sets: row.sets.map((s, k) => k === j ? { ...s, [key]: value } : s) }))} />
                </View>
              ))}
              <Button label={set.timed ? "Use reps" : "Use timer"} variant="plain" size="sm"
                onPress={() => edit(i, (row) => ({ ...row, sets: row.sets.map((s, k) => k === j ? { ...s, timed: !s.timed, reps: s.timed ? "10" : "30" } : s) }))} />
            </Row>
          ))}
          <Row gap={SPACE.sm} wrap>
            <Button label="Add set" size="sm" variant="secondary" disabled={exercise.sets.length >= 12}
              onPress={() => edit(i, (row) => ({ ...row, sets: [...row.sets, { ...row.sets[row.sets.length - 1] }] }))} />
            {exercise.sets.length > 1 && <Button label="Remove last set" size="sm" variant="plain"
              onPress={() => edit(i, (row) => ({ ...row, sets: row.sets.slice(0, -1) }))} />}
          </Row>
        </View>
      ))}
      <Button label="Add exercise" icon="add" variant="secondary" disabled={exercises.length >= 20} onPress={() => setPicking(true)} />
    </Sheet>
  );
}
