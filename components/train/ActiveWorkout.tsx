// The workout in progress: exercises and sets, a rest timer between sets,
// and finishing or discarding the session.
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";

import { Button, Card, Cell, EmptyState, Grid, Row, Screen, Segmented, Sheet, Stat, StickyBar, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import { formatDuration, formatNumber } from "@/lib/date";
import { completedSets, workoutVolume } from "@/lib/health";
import { newRecords } from "@/lib/records";
import { ActiveWorkout as Active, useStore } from "@/lib/store";
import { ExerciseCard } from "./ExerciseCard";
import { ExerciseList } from "./ExerciseList";
import type { SavedWorkout } from "./SavedBanner";

const REST_OPTIONS = [
  { value: 60, label: "1:00" },
  { value: 90, label: "1:30" },
  { value: 120, label: "2:00" },
  { value: 180, label: "3:00" },
];

/** Counts down between sets; buzzes when rest is over. */
function useRestTimer(now: number) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const left = endsAt ? Math.max(0, Math.round((endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (endsAt && left === 0) {
      setEndsAt(null);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [left, endsAt]);
  return {
    running: endsAt !== null,
    left,
    start: (sec: number) => setEndsAt(Date.now() + sec * 1000),
    add: (sec: number) => setEndsAt((t) => (t ?? Date.now()) + sec * 1000),
    stop: () => setEndsAt(null),
  };
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Txt variant="caption" tone="muted">
        {label}
      </Txt>
      <Txt variant="metricSm" num accessibilityLiveRegion={label === "Rest" ? "polite" : undefined}>
        {value}
      </Txt>
    </View>
  );
}

export function ActiveWorkout({ active, onSaved }: { active: Active; onSaved: (s: SavedWorkout | null) => void }) {
  const addExercise = useStore((s) => s.addExercise);
  const finishWorkout = useStore((s) => s.finishWorkout);
  const discardWorkout = useStore((s) => s.discardWorkout);

  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState<"finish" | "discard" | null>(null);
  const [restSec, setRestSec] = useState(90);
  const now = useNow(true);
  const rest = useRestTimer(now);

  const elapsed = formatDuration(Math.round((now - active.startedAt) / 1000));
  const volume = workoutVolume(active.exercises);
  const sets = completedSets(active.exercises);
  const empty = active.exercises.length === 0;

  const finish = () => {
    setConfirm(null);
    rest.stop();
    const before = useStore.getState().workouts;
    const w = finishWorkout();
    onSaved(w ? { w, prs: newRecords(w, before) } : null);
  };

  return (
    <Screen
      title="Workout"
      subtitle={`Started ${new Date(active.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
      action={<Button label="Discard" variant="plain" destructive onPress={() => setConfirm("discard")} />}
      footer={
        <StickyBar>
          {rest.running ? (
            <>
              <View style={{ flex: 1 }}>
                <Metric label="Rest" value={formatDuration(rest.left)} />
              </View>
              <Button label="+30 s" variant="pearl" size="sm" onPress={() => rest.add(30)} />
              <Button label="Skip rest" onPress={rest.stop} />
            </>
          ) : (
            <>
              <Row gap={SPACE.lg} style={{ flex: 1 }}>
                <Metric label="Time" value={elapsed} />
                <Metric label="Volume" value={`${formatNumber(volume)} kg`} />
              </Row>
              <Button label="Finish" onPress={() => setConfirm("finish")} />
            </>
          )}
        </StickyBar>
      }
    >
      <View style={{ gap: SPACE.md }}>
        {empty ? (
          <Card>
            <EmptyState
              icon="barbell-outline"
              title="Add your first exercise"
              body="Pick from the library. Sets you did last time are filled in for you."
              action={<Button label="Add exercise" icon="add" onPress={() => setPicker(true)} />}
            />
          </Card>
        ) : (
          <>
            <Grid>
              {active.exercises.map((ex) => (
                <Cell key={ex.id}>
                  <ExerciseCard ex={ex} onRest={() => rest.start(restSec)} />
                </Cell>
              ))}
            </Grid>
            <Button label="Add exercise" icon="add" variant="secondary" onPress={() => setPicker(true)} />
          </>
        )}

        <View style={{ gap: 6, marginTop: SPACE.sm }}>
          <Txt variant="captionStrong" tone="muted">
            Rest between sets
          </Txt>
          <Segmented value={restSec} onChange={setRestSec} options={REST_OPTIONS} />
        </View>
      </View>

      <Sheet visible={picker} onClose={() => setPicker(false)} title="Add exercise">
        <ExerciseList
          compact
          onPick={(name) => {
            addExercise(name);
            setPicker(false);
          }}
        />
      </Sheet>

      <Sheet
        visible={confirm === "finish"}
        onClose={() => setConfirm(null)}
        title={sets ? "Finish workout?" : "No sets done yet"}
        footer={sets ? <Button label="Save workout" full size="lg" onPress={finish} /> : <Button label="Keep training" full size="lg" onPress={() => setConfirm(null)} />}
      >
        {sets ? (
          <Row gap={SPACE.xl} wrap align="flex-start">
            <Stat value={elapsed} label="Time" />
            <Stat value={formatNumber(volume)} unit="kg" label="Volume" color={DATA.training} />
            <Stat value={String(sets)} label="Sets done" />
          </Row>
        ) : (
          <Txt tone="muted">Tick the circle next to each set you complete. Only ticked sets are saved.</Txt>
        )}
      </Sheet>

      <Sheet
        visible={confirm === "discard"}
        onClose={() => setConfirm(null)}
        title="Discard this workout?"
        footer={
          <Button
            label="Discard workout"
            destructive
            full
            size="lg"
            onPress={() => {
              setConfirm(null);
              rest.stop();
              discardWorkout();
            }}
          />
        }
      >
        <Txt tone="muted">Nothing from this session will be saved. This can’t be undone.</Txt>
      </Sheet>
    </Screen>
  );
}
