// Train: plan the week, start a workout, see the week, records and history. The pieces live
// in components/train.
import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { ActiveWorkout } from "@/components/train/ActiveWorkout";
import { ExerciseList } from "@/components/train/ExerciseList";
import { ExerciseMascot } from "@/components/train/ExerciseMascot";
import { History } from "@/components/train/History";
import { Planner } from "@/components/train/Planner";
import { CoachPlanSheet } from "@/components/train/PlanSheets";
import { Records } from "@/components/train/Records";
import { Routines } from "@/components/train/Routines";
import { RoutineRules } from "@/components/train/RoutineRules";
import { SavedBanner, SavedWorkout } from "@/components/train/SavedBanner";
import { WeekSummary } from "@/components/train/WeekSummary";
import { Button, Card, Cell, Grid, Row, Screen, Segmented, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { todayKey } from "@/lib/date";
import { sessionToStart } from "@/lib/plan";
import { useStore } from "@/lib/store";

const SECTIONS = [
  { value: "plan", label: "Workout plan" },
  { value: "routines", label: "Routines" },
  { value: "history", label: "History" },
] as const;

export default function Train() {
  const { isWide } = useLayout();
  const router = useRouter();
  const { planner, exercise, library } = useLocalSearchParams<{ planner?: string; exercise?: string; library?: string }>();
  const active = useStore((s) => s.activeWorkout);
  const startWorkout = useStore((s) => s.startWorkout);
  const addExercise = useStore((s) => s.addExercise);
  const startPlanned = useStore((s) => s.startPlanned);
  // With a session planned for today, the main button starts it.
  const plan = useStore((s) => s.plan);
  const workouts = useStore((s) => s.workouts);
  const session = useMemo(() => sessionToStart(plan, todayKey(), workouts), [plan, workouts]);
  const [saved, setSaved] = useState<SavedWorkout | null>(null);
  const [section, setSection] = useState<(typeof SECTIONS)[number]["value"]>("plan");
  const [browse, setBrowse] = useState(false);
  const closePlanner = () => {
    if (planner) router.setParams({ planner: "" });
  };
  const closeLibrary = () => {
    setBrowse(false);
    if (exercise || library) router.setParams({ exercise: "", library: "" });
  };

  const planSheet = (planner === "today" || planner === "week") && <CoachPlanSheet initialScope={planner === "today" ? "today" : "week"} onClose={closePlanner} />;
  if (active) return <>
    <ActiveWorkout active={active} onSaved={setSaved} libraryExercise={exercise || undefined} showLibrary={library === "1"} onCloseLibrary={closeLibrary} showGuide={!planSheet} />
    {planSheet}
  </>;

  return (
    <Screen title="Train">
      <View style={{ gap: SPACE.stack }}>
        {saved && <SavedBanner saved={saved} onClose={() => setSaved(null)} />}
        <Card tone="tile" style={{ padding: isWide ? SPACE.lg : SPACE.md }}>
          <View style={[styles.hero, isWide && styles.heroWide]}>
            <View style={styles.heroText}>
              {session ? (
                <>
                  <Txt variant="footnote" tone="onTileMuted">Today&apos;s training</Txt>
                  <Txt variant={isWide ? "title" : "tagline"} tone="onTile">{session.title}</Txt>
                  <Txt tone="onTileMuted">
                    {session.exercises.length} of {session.total} exercises to go: {session.exercises.slice(0, 3).map((e) => e.name).join(", ")}
                    {session.exercises.length > 3 ? " and more" : ""}.
                  </Txt>
                </>
              ) : (
                <>
                  <Txt variant={isWide ? "title" : "tagline"} tone="onTile">Start a session</Txt>
                  <Txt tone="onTileMuted">Build as you go, or start from an exercise in the library.</Txt>
                </>
              )}
              <Row gap={SPACE.xs} wrap style={{ marginTop: SPACE.xs }}>
                {session ? (
                  <>
                    <Button label="Start this workout" icon="play" onPress={() => startPlanned(session.exercises, session.title)} />
                    <Button label="Empty workout" variant="plain" onTile onPress={startWorkout} />
                  </>
                ) : (
                  <Button label="Start workout" icon="play" onPress={startWorkout} />
                )}
                <Button label="Browse by muscle" icon="body-outline" variant="plain" onTile onPress={() => setBrowse(true)} />
              </Row>
            </View>
            {isWide && <View style={styles.heroArt} aria-hidden><ExerciseMascot movement="barbellSquat" seconds={null} middle /></View>}
          </View>
        </Card>
        <Segmented fill value={section} onChange={setSection} options={[...SECTIONS]} />
        {section === "plan" && <><Planner /><WeekSummary /></>}
        {section === "routines" && <Grid><Cell><Routines /></Cell><Cell><RoutineRules /></Cell></Grid>}
        {section === "history" && <Grid><Cell><History /></Cell><Cell><Records /></Cell></Grid>}
      </View>
      {planSheet}
      {(browse || exercise || library === "1") && (
        <Sheet visible title="Exercise library" onClose={closeLibrary}>
          <ExerciseList key={exercise || "library"} initialExercise={exercise} pickLabel="Start with this exercise" onPick={(name) => { closeLibrary(); addExercise(name); }} />
        </Sheet>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: SPACE.lg },
  heroWide: { flexDirection: "row", alignItems: "center" },
  heroText: { flex: 1, gap: SPACE.xs },
  heroArt: { flexBasis: 250, flexShrink: 0 },
});
