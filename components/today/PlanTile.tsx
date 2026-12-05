// Today → Today's training: the session the week plan has for today, with a
// one-tap start. Without a plan it invites the user to make one on Train.
import { Href, router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Card, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RING, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { todayKey } from "@/lib/date";
import { dayStatus, doneOn, hasPlan, isWorkout, planFor } from "@/lib/plan";
import { useStore } from "@/lib/store";

export function PlanTile() {
  const { c } = useTheme();
  const plan = useStore((s) => s.plan);
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.activeWorkout);
  const startPlanned = useStore((s) => s.startPlanned);
  const today = todayKey();
  const openTrain = () => router.navigate("/train" as Href);

  const day = hasPlan(plan) ? planFor(plan, today) : null;
  const status = hasPlan(plan) ? dayStatus(plan, today, today, workouts) : null;
  const ticked = doneOn(plan, today, workouts);
  const left = isWorkout(day) ? day.exercises.filter((e) => !ticked.has(e.name.trim().toLowerCase())) : [];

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
  const done = status?.status === "done" || status?.status === "extra";

  return (
    <Card style={{ flexGrow: 1 }}>
      <Pressable
        onPress={openTrain}
        accessibilityRole="link"
        accessibilityLabel={`Today's training: ${title}. ${sub} Open Train`}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
      >
        <View style={[styles.badge, { borderColor: done ? RING.move : c.primary }]}>
          <Ionicons name={done ? "checkmark" : day?.rest ? "leaf-outline" : "barbell-outline"} size={24} color={done ? RING.move : c.primary} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="caption" tone="muted">
            Today&apos;s training
          </Txt>
          <Txt variant="bodyStrong">{title}</Txt>
          <Txt variant="caption" tone="muted" numberOfLines={2}>
            {sub}
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
      </Pressable>
      {isWorkout(day) && !done && !active && left.length > 0 && (
        <Button
          label="Start this workout"
          icon="play"
          onPress={() => {
            startPlanned(left);
            openTrain();
          }}
          style={{ marginTop: SPACE.sm }}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  badge: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, alignItems: "center", justifyContent: "center" },
});
