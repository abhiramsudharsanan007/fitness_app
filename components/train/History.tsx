// Past workouts, newest first: tap one to see its sets, repeat it or delete it.
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Card, Divided, EmptyState, Row, SectionTitle, Txt } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { formatLength, formatNumber, relativeDay } from "@/lib/date";
import { completedSets } from "@/lib/health";
import { useStore, Workout } from "@/lib/store";
import { offerUndo } from "@/lib/undo";
import { SaveRoutineSheet } from "./Routines";

function HistoryItem({ w }: { w: Workout }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const removeWorkout = useStore((s) => s.removeWorkout);
  const repeatWorkout = useStore((s) => s.repeatWorkout);
  const [saving, setSaving] = useState(false);
  return (
    <View>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      >
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {w.exercises.map((e) => e.name).join(", ")}
          </Txt>
          <Txt variant="caption" tone="muted" num>
            {relativeDay(w.date)}, {formatLength(w.durationSec)}, {completedSets(w.exercises)} sets
          </Txt>
        </View>
        <Txt variant="bodyStrong" num>
          {formatNumber(w.volume)}
          <Txt variant="caption" tone="muted">
            {" "}
            kg
          </Txt>
        </Txt>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={c.inkSubtle} />
      </Pressable>
      {open && (
        <View style={styles.detail}>
          {w.exercises.map((e) => (
            <Row key={e.id} gap={12}>
              <Txt variant="caption" style={{ flex: 1 }}>
                {e.name}
              </Txt>
              <Txt variant="caption" tone="muted" num>
                {e.sets.map((s) => s.durationSec !== undefined ? `${s.durationSec} s` : `${s.weight}×${s.reps}`).join("  ")}
              </Txt>
            </Row>
          ))}
          <Row gap={6} wrap>
            <Button label="Repeat this workout" icon="repeat" variant="secondary" size="sm" onPress={() => repeatWorkout(w)} />
            <Button label="Save as routine" icon="bookmark-outline" variant="secondary" size="sm" onPress={() => setSaving(true)} />
            <Button
              label="Delete"
              icon="trash-outline"
              variant="plain"
              destructive
              onPress={() => {
                removeWorkout(w.id);
                offerUndo("Workout deleted", () => useStore.setState((s) => ({ workouts: [...s.workouts, w].sort((a, b) => a.startedAt - b.startedAt) })));
              }}
            />
          </Row>
        </View>
      )}
      <SaveRoutineSheet exercises={saving ? w.exercises : null} onClose={() => setSaving(false)} />
    </View>
  );
}

export function History() {
  const workouts = useStore((s) => s.workouts);
  const [count, setCount] = useState(8);
  const shown = useMemo(() => [...workouts].reverse().slice(0, count), [workouts, count]);
  return (
    <Card>
      <SectionTitle title="History" detail={workouts.length ? `${workouts.length} workouts logged` : undefined} />
      {shown.length === 0 ? (
        <EmptyState icon="time-outline" title="No workouts yet" body="Start a workout, tick off your sets, and it shows up here." />
      ) : (
        <>
          <Divided>
            {shown.map((w) => (
              <HistoryItem key={w.id} w={w} />
            ))}
          </Divided>
          {workouts.length > shown.length && (
            <Button label={`Show ${Math.min(10, workouts.length - shown.length)} more`} variant="plain" onPress={() => setCount((n) => n + 10)} />
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, minHeight: 56 },
  detail: { paddingBottom: 12, gap: 6 },
});
