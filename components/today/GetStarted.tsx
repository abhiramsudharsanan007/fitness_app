// A new account's first week: a short checklist that ticks itself off as the
// user tries each part of the app, instead of a wall of zeros. It goes away
// when everything is done (after a short "all set"), or when dismissed.
import { Href, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

import type { QuickKind } from "@/components/health/QuickLog";
import { Ionicons } from "@/components/ui/Icon";
import { Card, IconButton, Meter, Txt } from "@/components/ui";
import { DATA, RING, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";

type Step = { key: string; label: string; hint: string; done: boolean; color: string; go: () => void };

export function GetStarted({ onLog }: { onLog: (kind: QuickKind) => void }) {
  const { c } = useTheme();
  const router = useRouter();
  const demo = useStore((s) => s.demo);
  const hidden = useStore((s) => !!s.settings.checklistHidden);
  const setSettings = useStore((s) => s.setSettings);
  // Booleans only, so Today doesn't re-render on every log.
  const done = useStore(
    useShallow((s) => {
      const days = Object.values(s.days);
      return {
        meal: s.meals.length > 0,
        water: days.some((d) => (d.waterMl ?? 0) > 0),
        steps: days.some((d) => (d.steps ?? 0) > 0),
        // Setup already records one weigh-in, so look for a second.
        weight: s.weights.length > 1,
        workout: s.workouts.length > 0,
        coach: s.chat.some((m) => m.role === "user"),
      };
    }),
  );

  if (demo || hidden) return null;

  const steps: Step[] = [
    {
      key: "meal",
      label: "Log your first meal",
      hint: "Describe it in plain words, snap it or scan it",
      done: done.meal,
      color: DATA.calories,
      go: () => router.navigate("/food"),
    },
    { key: "water", label: "Add a glass of water", hint: "One tap on Today’s checklist", done: done.water, color: DATA.water, go: () => onLog("water") },
    { key: "steps", label: "Enter today’s steps", hint: "Copy the number from your phone or watch", done: done.steps, color: RING.move, go: () => onLog("steps") },
    { key: "workout", label: "Log a workout", hint: "Sets, reps and a rest timer", done: done.workout, color: RING.exercise, go: () => router.navigate("/train") },
    { key: "weight", label: "Weigh in again", hint: "Weekly weigh-ins draw your trend", done: done.weight, color: DATA.weight, go: () => onLog("weight") },
    { key: "coach", label: "Ask the coach something", hint: "It sees a summary of your days", done: done.coach, color: RING.fuel, go: () => router.navigate("/coach" as Href) },
  ];
  const count = steps.filter((s) => s.done).length;
  const all = count === steps.length;

  return (
    <Animated.View exiting={FadeOut.duration(250)}>
      <Card>
        <View style={styles.head}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="tagline">{all ? "You’re all set" : "Your first week"}</Txt>
            <Txt variant="caption" tone="muted">
              {all ? "You’ve tried every part of the app. Your trends fill in from here." : `${count} of ${steps.length} done. Try each part of the app once.`}
            </Txt>
          </View>
          <IconButton icon="close" label={all ? "Close" : "Hide the checklist"} size={32} onPress={() => setSettings({ checklistHidden: true })} />
        </View>
        <Meter value={count} max={steps.length} color={c.primary} height={6} />
        {!all && (
          <View style={{ marginTop: SPACE.sm }}>
            {steps.map((s) => (
              <Pressable
                key={s.key}
                onPress={s.go}
                disabled={s.done}
                accessibilityRole="button"
                accessibilityState={{ checked: s.done, disabled: s.done }} aria-checked={s.done}
                accessibilityLabel={`${s.label}${s.done ? ", done" : ""}`}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.row, (pressed || hovered) && !s.done && { backgroundColor: c.chip }]}
              >
                <View style={[styles.check, s.done ? { backgroundColor: s.color, borderColor: s.color } : { borderColor: c.inkSubtle }]}>
                  {s.done && <Ionicons name="checkmark" size={14} color="#16122e" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong" tone={s.done ? "muted" : "ink"} style={s.done && { textDecorationLine: "line-through" }}>
                    {s.label}
                  </Txt>
                  {!s.done && (
                    <Txt variant="footnote" tone="muted">
                      {s.hint}
                    </Txt>
                  )}
                </View>
                {!s.done && <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} />}
              </Pressable>
            ))}
          </View>
        )}
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", gap: SPACE.sm, marginBottom: SPACE.sm },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 14 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
