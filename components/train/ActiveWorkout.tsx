// The workout in progress: exercises and sets, a rest timer between sets,
// and finishing or discarding the session. Saving a set from the guide opens
// one "between sets" panel: what was saved (with Undo), the rest countdown and
// the next set, with Start next set as the one main action. The rest end time
// and that panel are kept on the workout, so a refresh mid-rest keeps them.
import * as Haptics from "expo-haptics";
import { useIsFocused } from "@react-navigation/native";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";

import { Button, Card, Cell, EmptyState, Grid, Meter, Row, Screen, Segmented, Sheet, Stat, StickyBar, Txt } from "@/components/ui";
import { DATA, RING, SPACE } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import { formatDuration, formatNumber } from "@/lib/date";
import { completedSets, workoutVolume } from "@/lib/health";
import { lastSession } from "@/lib/overload";
import { newRecords } from "@/lib/records";
import { ActiveWorkout as Active, useStore } from "@/lib/store";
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

/** Counts down between sets (the end time lives on the workout); buzzes when rest is over. */
function useRestTimer(now: number, endsAt: number | undefined) {
  const setBetweenSets = useStore((s) => s.setBetweenSets);
  const setEndsAt = useCallback((restEndsAt: number | undefined) => setBetweenSets({ restEndsAt }), [setBetweenSets]);
  const left = endsAt ? Math.max(0, Math.round((endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (endsAt && left === 0) {
      setEndsAt(undefined);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [left, endsAt, setEndsAt]);
  return {
    running: !!endsAt,
    left,
    start: (sec: number) => setEndsAt(Date.now() + sec * 1000),
    add: (sec: number) => setEndsAt((endsAt ?? Date.now()) + sec * 1000),
    stop: () => setEndsAt(undefined),
  };
}

/** "10 reps · 60 kg" or "0:45". */
const setText = (set: { reps: number; weight: number; durationSec?: number }) =>
  set.durationSec !== undefined ? formatDuration(set.durationSec) : `${set.reps} ${set.reps === 1 ? "rep" : "reps"} · ${set.weight ? `${formatNumber(set.weight, 1)} kg` : "no weight"}`;

/** What the same set was last time, under today's numbers. */
function LastTime({ name, index, onTile }: { name: string; index: number; onTile?: boolean }) {
  const workouts = useStore((s) => s.workouts);
  const set = useMemo(() => lastSession(name, workouts)[index], [name, index, workouts]);
  return set ? <Txt variant="caption" tone={onTile ? "onTileMuted" : "muted"} num>Last time: {setText(set)}</Txt> : null;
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
  const rest = useRestTimer(now, active.restEndsAt);
  const setBetweenSets = useStore((s) => s.setBetweenSets);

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
    setGuide(undefined);
    setBetweenSets({ restEndsAt: Date.now() + restSec * 1000, justSaved: { exerciseId: id, setIndex: guidedIndex, before: guidedSet } });
  };

  // The between-sets panel: shown after a set saved from the guide, until the next one starts.
  const saved = active.justSaved;
  const savedExercise = saved ? active.exercises.find((ex) => ex.id === saved.exerciseId) : undefined;
  const savedSet = savedExercise?.sets[saved?.setIndex ?? -1];
  const upNext = savedExercise?.sets.some((set) => !set.done) ? savedExercise : active.exercises.find((ex) => ex.sets.some((set) => !set.done));
  const upNextIndex = upNext?.sets.findIndex((set) => !set.done) ?? -1;
  const between = !!(saved && savedExercise && savedSet?.done) && focused && showGuide && !showLibrary && !libraryExercise && !guided;
  const startNext = () => {
    if (!upNext) return;
    setBetweenSets({ restEndsAt: undefined, justSaved: undefined });
    openGuide(upNext.id);
  };
  const undoSaved = () => {
    if (!saved || !savedExercise) return;
    useStore.getState().updateSet(saved.exerciseId, saved.setIndex, saved.before);
    setBetweenSets({ restEndsAt: undefined, justSaved: undefined });
    setGuide({ exerciseId: saved.exerciseId, setIndex: saved.setIndex, progress: 0 });
  };

  return (
    <Screen
      title="Workout"
      subtitle={active.title ?? `Started ${new Date(active.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
      action={<Button label="Discard" variant="plain" destructive onPress={() => setConfirm("discard")} />}
      footer={
        <StickyBar>
          {/* While the between-sets panel is open, the rest lives there. */}
          {rest.running && !between ? (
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
                <Txt variant="caption" tone="onTileMuted">{nextSet.durationSec !== undefined ? formatDuration(nextSet.durationSec) : `${nextSet.reps} reps`} · {nextSet.weight ? `${formatNumber(nextSet.weight, 1)} kg` : "No weight added"}</Txt>
                <LastTime name={nextExercise.name} index={nextIndex} onTile />
              </View>
              <Button label="Start next set" icon="play" onPress={() => { setBetweenSets({ restEndsAt: undefined, justSaved: undefined }); openGuide(nextExercise.id); }} style={{ alignSelf: "flex-start" }} />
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
            <Txt variant="caption" tone="muted">{guidedSet.durationSec !== undefined ? formatDuration(guidedSet.durationSec) : `${guidedSet.reps} reps · ${formatNumber(guidedSet.weight, 1)} kg`}</Txt>
          </Row>}
          {guidedSet && <LastTime name={guided.name} index={guidedIndex} />}
          <Suspense fallback={<ActivityIndicator accessibilityLabel="Loading workout guide" />}>
            <WorkoutGuide key={`${guided.id}-${guidedIndex}`} name={guided.name} reps={guidedSet?.reps} weight={guidedSet?.weight} durationSec={guidedSet?.durationSec} progress={guide?.progress} initialPace={guide?.pace} onProgress={saveProgress} onLog={logGuidedSet} />
          </Suspense>
          {guidedSet && <Txt variant="caption" tone="muted">
            {following ? `Next: ${following.id === guided.id ? "another set of " : ""}${following.name}` : "Last planned set"}
          </Txt>}
        </Sheet>
      )}

      {between && savedExercise && savedSet && saved && (
        <Sheet
          visible
          title="Set saved"
          onClose={() => setBetweenSets({ justSaved: undefined })}
          footer={
            upNext ? (
              <Button label="Start next set" icon="play" full size="lg" onPress={startNext} />
            ) : (
              <Button label="Finish workout" full size="lg" onPress={() => { setBetweenSets({ restEndsAt: undefined, justSaved: undefined }); setConfirm("finish"); }} />
            )
          }
        >
          <View style={{ gap: SPACE.lg }}>
            <Row gap={SPACE.sm}>
              <Ionicons name="checkmark-circle" size={26} color={RING.move} />
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">{savedExercise.name}, set {saved.setIndex + 1} of {savedExercise.sets.length}</Txt>
                <Txt variant="caption" tone="muted" num>{setText(savedSet)}</Txt>
              </View>
              <Button label="Undo" variant="plain" size="sm" onPress={undoSaved} />
            </Row>
            <View style={{ alignItems: "center", gap: SPACE.xs }}>
              <Txt variant="caption" tone="muted">{rest.running ? "Rest" : "Rest done"}</Txt>
              <Txt variant="numeral" num accessibilityLiveRegion="polite" accessibilityLabel={rest.running ? `Rest: ${rest.left} seconds left` : "Rest done"}>
                {formatDuration(rest.running ? rest.left : 0)}
              </Txt>
              {rest.running ? (
                <Row gap={SPACE.xs}>
                  <Button label="+30 s" variant="pearl" size="sm" onPress={() => rest.add(30)} />
                  <Button label="Skip rest" variant="plain" size="sm" onPress={rest.stop} />
                </Row>
              ) : (
                <Txt variant="caption" tone="muted">Ready when you are.</Txt>
              )}
            </View>
            <View style={{ gap: 2 }}>
              <Txt variant="captionStrong" tone="muted">{upNext ? `Up next · set ${upNextIndex + 1} of ${upNext.sets.length}` : "All planned sets done"}</Txt>
              {upNext ? (
                <>
                  <Txt variant="bodyStrong">{upNext.id === savedExercise.id ? `Another set of ${upNext.name}` : upNext.name}</Txt>
                  <Txt variant="caption" tone="muted" num>{setText(upNext.sets[upNextIndex])}</Txt>
                  <LastTime name={upNext.name} index={upNextIndex} />
                </>
              ) : (
                <Txt variant="caption" tone="muted">Add another exercise, or finish and save the workout.</Txt>
              )}
            </View>
          </View>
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
