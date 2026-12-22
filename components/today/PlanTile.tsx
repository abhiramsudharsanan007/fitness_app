// Today → Today's training: the session the week plan has for today, with a
// one-tap start. Without a plan it invites the user to make one on Train.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Card, Meter, Sheet, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, RING, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { todayKey } from "@/lib/date";
import { isRepRange, dayStatus, doneOn, hasPlan, isWorkout, planFor, planKey } from "@/lib/plan";
import { useStore } from "@/lib/store";

export function PlanTile() {
  const { c } = useTheme();
  const plan = useStore((s) => s.plan);
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.activeWorkout);
  const startPlanned = useStore((s) => s.startPlanned);
  const [preview, setPreview] = useState(false);
  const today = todayKey();
  const openTrain = () => router.navigate("/train");
  const openPlanner = () => router.navigate({ pathname: "/train", params: { planner: "today" } });

  const day = hasPlan(plan) ? planFor(plan, today) : null;
  const status = hasPlan(plan) ? dayStatus(plan, today, today, workouts) : null;
  const ticked = doneOn(plan, today, workouts);
  const left = isWorkout(day) ? day.exercises.filter((e) => !ticked.has(planKey(e.name))) : [];

  const title = !hasPlan(plan)
    ? "Plan your training week"
    : isWorkout(day)
      ? day.title
      : day?.rest
        ? "Rest day"
        : status?.status === "extra"
          ? "Trained today"
          : "Nothing planned";
  const sub = !hasPlan(plan)
    ? "Pick your training days and tick them off as you go."
    : isWorkout(day)
      ? status?.status === "done"
        ? `Done: all ${day.exercises.length} exercises.`
        : `${left.length} of ${day.exercises.length} exercises to go: ${left.map((e) => e.name).slice(0, 3).join(", ")}${left.length > 3 ? " and more" : ""}.`
      : day?.rest
        ? "Recovery is when muscles grow. A walk or some stretching is plenty."
        : "Nothing on the plan today. Add a session on Train if you feel like it.";
  // The card itself names the exercises on one line; the count is on the bar below.
  const names = left.map((e) => e.name).join(", ");
  const done = status?.status === "done" || status?.status === "extra";
  const lighter = left.map((exercise) => ({ ...exercise, sets: Math.max(1, exercise.sets - 1), reps: isRepRange(exercise.reps) ? String(parseInt(exercise.reps, 10)) : exercise.reps }));
  const canStart = !done && left.length > 0;
  const activeSets = active?.exercises.flatMap((exercise) => exercise.sets);
  const total = activeSets?.length ?? (isWorkout(day) ? day.exercises.length : 0);
  const complete = activeSets?.filter((set) => set.done).length ?? total - left.length;
  const progressLabel = `${complete} of ${total} ${active ? "sets" : "exercises"} done`;
  const displayTitle = active ? active.title ?? "Workout in progress" : title;
  const start = (exercises: typeof left) => {
    startPlanned(exercises, isWorkout(day) ? day.title : undefined);
    setPreview(false);
    openTrain();
  };

  return (
    <Card tone="tile" style={{ flexGrow: 1, gap: SPACE.md }}>
      <Pressable
        onPress={openTrain}
        accessibilityRole="link"
        accessibilityLabel={`Today's training: ${displayTitle}. ${active ? "Continue your workout." : sub} Open Train`}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
      >
        <View style={[styles.badge, { borderColor: done ? RING.move : c.primaryOnTile, backgroundColor: c.tile2 }]} aria-hidden>
          <Ionicons name={done ? "checkmark" : day?.rest ? "leaf-outline" : "barbell-outline"} size={22} color={done ? RING.move : c.primaryOnTile} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="captionStrong" tone="onTileMuted">
            Today&apos;s training
          </Txt>
          <Txt variant="tagline" tone="onTile">{displayTitle}</Txt>
          <Txt variant="caption" tone="onTileMuted" numberOfLines={!active && names ? 1 : undefined}>
            {active ? "Continue from your last saved set." : names || sub}
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.onTileMuted} />
      </Pressable>
      {total > 0 && <View style={{ gap: SPACE.xs }}>
        <Txt variant="footnote" tone="onTileMuted">{progressLabel}</Txt>
        <Meter value={complete} max={total} onTile color={done ? RING.move : c.primaryOnTile} label={progressLabel} height={5} />
      </View>}
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: SPACE.xs }}>
        <Button
          label={active ? "Resume workout" : canStart ? "Start this workout" : "Plan today’s workout"}
          icon={active || canStart ? "play" : "calendar-outline"}
          onPress={active ? openTrain : canStart ? () => start(left) : openPlanner}
        />
        {!active && canStart && left.some((exercise) => exercise.sets > 1) && (
          <Button label="Go lighter" accessibilityLabel="Go lighter: preview a lighter session" variant="plain" onTile onPress={() => setPreview(true)} />
        )}
      </View>
      {preview && <Sheet visible title="Lighter session" onClose={() => setPreview(false)}
        footer={<Button label="Start lighter session" full disabled={!!active || !canStart} onPress={() => start(lighter)} />}>
        <Txt tone="muted">Reduce sets for this workout. The saved plan stays the same.</Txt>
        {lighter.map((exercise, index) => (
          <Txt key={index}>{exercise.name} · {left[index].sets} → {exercise.sets} sets · {exercise.reps}</Txt>
        ))}
      </Sheet>}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  badge: { width: 48, height: 48, borderRadius: RADIUS.md, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
