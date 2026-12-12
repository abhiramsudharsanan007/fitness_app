// The workout in progress: exercises and sets, a rest timer between sets,
// and finishing or discarding the session.
import * as Haptics from "expo-haptics";
import { useIsFocused } from "@react-navigation/native";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";

import { Button, Card, Cell, EmptyState, Grid, Meter, Row, Screen, Segmented, Sheet, Stat, StickyBar, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import { formatDuration, formatNumber } from "@/lib/date";
import { completedSets, workoutVolume } from "@/lib/health";
import { newRecords } from "@/lib/records";
import { ActiveWorkout as Active, useStore } from "@/lib/store";
import { offerUndo } from "@/lib/undo";
import { ExerciseCard } from "./ExerciseCard";
import { ExerciseList } from "./ExerciseList";
import type { SavedWorkout } from "./SavedBanner";

const WorkoutGuide = lazy(() => import("./WorkoutGuide"));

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

export function ActiveWorkout({ active, onSaved, libraryExercise, showLibrary, onCloseLibrary, showGuide = true }: {
  active: Active; onSaved: (s: SavedWorkout | null) => void; libraryExercise?: string; showLibrary?: boolean;
  onCloseLibrary: () => void; showGuide?: boolean;
}) {
  const addExercise = useStore((s) => s.addExercise);
  const finishWorkout = useStore((s) => s.finishWorkout);
  const discardWorkout = useStore((s) => s.discardWorkout);

  const [picker, setPicker] = useState(false);
  const setGuide = useStore((s) => s.setWorkoutGuide);
  const focused = useIsFocused();
  const [confirm, setConfirm] = useState<"finish" | "discard" | null>(null);
  const [restSec, setRestSec] = useState(90);
  const now = useNow(true);
  const rest = useRestTimer(now);

  const elapsed = formatDuration(Math.round((now - active.startedAt) / 1000));
  const volume = workoutVolume(active.exercises);
  const sets = completedSets(active.exercises);
  const totalSets = active.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
  const empty = active.exercises.length === 0;
  const guide = active.guide;
  const guided = focused && showGuide && !showLibrary && !libraryExercise ? active.exercises.find((ex) => ex.id === guide?.exerciseId) : undefined;
  const guidedIndex = guide?.setIndex ?? -1;
  const guidedSet = guided?.sets[guidedIndex];
  const nextExercise = active.exercises.find((ex) => ex.sets.some((set) => !set.done));
  const nextIndex = nextExercise?.sets.findIndex((set) => !set.done) ?? -1;
  const nextSet = nextExercise?.sets[nextIndex];
  const following = guided?.sets.slice(guidedIndex + 1).some((set) => !set.done)
    ? guided
    : active.exercises.find((exercise) => exercise.id !== guided?.id && exercise.sets.some((set) => !set.done));

  const openGuide = (exerciseId: string) => {
    const index = active.exercises.find((exercise) => exercise.id === exerciseId)?.sets.findIndex((set) => !set.done) ?? -1;
    setGuide({ exerciseId, setIndex: index, progress: 0 });
  };
  const guideExerciseId = guide?.exerciseId;
  const saveProgress = useCallback((progress: number, pace?: number) => {
    const latest = useStore.getState().activeWorkout?.guide;
    if (latest && latest.exerciseId === guideExerciseId && latest.setIndex === guidedIndex && (latest.progress !== progress || latest.pace !== pace)) {
      setGuide({ ...latest, progress, pace });
    }
  }, [guideExerciseId, guidedIndex, setGuide]);

  const finish = () => {
    setConfirm(null);
    rest.stop();
    const before = useStore.getState().workouts;
    const w = finishWorkout();
    onSaved(w ? { w, prs: newRecords(w, before) } : null);
  };

  const logGuidedSet = (reps: number, weight: number, durationSec?: number) => {
    if (!guided || !guidedSet) return;
    const id = guided.id;
    const currentSet = () => useStore.getState().activeWorkout?.exercises.find((ex) => ex.id === id)?.sets[guidedIndex];
    if (currentSet() !== guidedSet) return;
    useStore.getState().updateSet(id, guidedIndex, { reps, weight, durationSec, done: true });
    const recorded = currentSet();
    setGuide(undefined);
    rest.start(restSec);
    offerUndo(`Logged ${durationSec !== undefined ? `${durationSec} seconds` : `${reps} ${reps === 1 ? "rep" : "reps"}`} of ${guided.name}.`, () => {
      if (recorded && currentSet() === recorded) useStore.getState().updateSet(id, guidedIndex, guidedSet);
    });
  };

  return (
    <Screen
      title="Workout"
      subtitle={active.title ?? `Started ${new Date(active.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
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
        {totalSets > 0 && (
          <Card tone="tile" style={{ gap: SPACE.sm }}>
            <Txt variant="captionStrong" tone="onTileMuted">{sets} of {totalSets} sets complete</Txt>
            <Meter value={sets} max={totalSets} color={DATA.training} onTile height={5} label="Workout progress" />
            {nextExercise && nextSet ? <>
              <View style={{ gap: 3 }}>
                <Txt variant="captionStrong" tone="onTileMuted">Up next · Set {nextIndex + 1} of {nextExercise.sets.length}</Txt>
                <Txt variant="tagline" tone="onTile">{nextExercise.name}</Txt>
                <Txt variant="caption" tone="onTileMuted">{nextSet.durationSec !== undefined ? formatDuration(nextSet.durationSec) : `${nextSet.reps} reps`} · {nextSet.weight ? `${formatNumber(nextSet.weight)} kg` : "No weight added"}</Txt>
              </View>
              <Button label="Open next set" icon="play" onPress={() => { rest.stop(); openGuide(nextExercise.id); }} style={{ alignSelf: "flex-start" }} />
            </> : <Txt variant="tagline" tone="onTile">All sets complete</Txt>}
          </Card>
        )}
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
                  <ExerciseCard ex={ex} onRest={() => rest.start(restSec)} onGuide={() => openGuide(ex.id)} />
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

      {(picker || libraryExercise || showLibrary) && <Sheet visible onClose={() => { setPicker(false); onCloseLibrary(); }} title="Add exercise">
        <ExerciseList
          key={libraryExercise || "library"}
          initialExercise={libraryExercise}
          onPick={(name) => {
            addExercise(name);
            setPicker(false);
            onCloseLibrary();
          }}
        />
      </Sheet>}

      {guided && (
        <Sheet visible title={guided.name} onClose={() => setGuide(undefined)}>
          {guidedSet && <Row gap={SPACE.xs} wrap>
            <Txt variant="captionStrong" style={{ flex: 1 }}>Set {guidedIndex + 1} of {guided.sets.length}</Txt>
            <Txt variant="caption" tone="muted">{guidedSet.durationSec !== undefined ? formatDuration(guidedSet.durationSec) : `${guidedSet.reps} reps · ${formatNumber(guidedSet.weight)} kg`}</Txt>
          </Row>}
          <Suspense fallback={<ActivityIndicator accessibilityLabel="Loading workout guide" />}>
            <WorkoutGuide key={`${guided.id}-${guidedIndex}`} name={guided.name} reps={guidedSet?.reps} weight={guidedSet?.weight} durationSec={guidedSet?.durationSec} progress={guide?.progress} initialPace={guide?.pace} onProgress={saveProgress} onLog={logGuidedSet} />
          </Suspense>
          {guidedSet && <Txt variant="caption" tone="muted">
            {following ? `Next: ${following.id === guided.id ? "another set of " : ""}${following.name}` : "Last planned set"}
          </Txt>}
        </Sheet>
      )}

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
