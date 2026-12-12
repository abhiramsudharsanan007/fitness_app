// A log offered in the Coach chat ("Log 500 ml water?", or a meal read from
// "had 2 idli and sambar"). Nothing is saved until the user taps Log; after
// that the card says what was logged, with Undo in the usual toast.
import { Href, router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { MEAL_OPTIONS } from "@/components/food/meal-time";
import { MealDraftEditor } from "@/components/food/composer/MealDraftEditor";
import { Button, Segmented, Sheet, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, relativeDay, timeNow } from "@/lib/date";
import type { LiftLine } from "@/lib/chat-workout";
import { ChatAction, ChatMessage, totalsFromItems, useStore } from "@/lib/store";
import { offerUndo } from "@/lib/undo";
import { useWeightUnit } from "@/lib/units";
import { LiftDraft } from "./LiftDraft";

const mealName = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);

/** One line on what the action logs, e.g. "500 ml of water". */
function what(a: ChatAction, fmtWeight: (kg: number) => string) {
  switch (a.kind) {
    case "water":
      return `${formatNumber(a.ml)} ml of water`;
    case "weight":
      return `a weigh-in of ${fmtWeight(a.kg)}`;
    case "steps":
      return `${formatNumber(a.steps)} steps`;
    case "sleep":
      return `${a.hours} hours of sleep`;
    case "food":
      return `${a.name}, ${formatNumber(a.kcal)} kcal`;
    case "workout":
      return a.lifts.length
        ? `a workout of ${a.lifts.length} exercise${a.lifts.length === 1 ? "" : "s"}`
        : `${a.minutes} min of ${(a.label ?? "exercise").toLowerCase()}`;
  }
}

/** "3 × 10 at 60 kg", or "3 × 10" with no weight. */
const liftLine = (l: LiftLine) => `${l.sets} × ${l.reps}${l.kg ? ` at ${formatNumber(l.kg)} kg` : ""}`;

export function LogCard({ m }: { m: ChatMessage }) {
  const { c } = useTheme();
  const u = useWeightUnit();
  const update = useStore((s) => s.updateChatAction);
  const [editing, setEditing] = useState(false);
  const a = m.action!;
  const day = relativeDay(a.date).toLowerCase();

  const log = () => {
    const st = useStore.getState();
    let undo: () => void;
    if (a.kind === "food") {
      const { meal, name, items, kcal, protein, carbs, fat, fiber } = a;
      st.addMeal({ date: a.date, time: timeNow(), meal, name, items, kcal, protein, carbs, fat, fiber, source: "ai" });
      const id = useStore.getState().meals.at(-1)?.id;
      undo = () => id && useStore.getState().removeMeal(id);
    } else if (a.kind === "water") {
      st.addWater(a.ml, a.date);
      undo = () => useStore.getState().addWater(-a.ml, a.date);
    } else if (a.kind === "weight") {
      const before = st.weights.find((w) => w.date === a.date)?.kg;
      st.logWeight(a.kg, a.date);
      undo = () => (before !== undefined ? useStore.getState().logWeight(before, a.date) : useStore.getState().removeWeight(a.date));
    } else if (a.kind === "steps") {
      const before = st.days[a.date]?.steps;
      st.updateDay(a.date, { steps: a.steps });
      undo = () => useStore.getState().updateDay(a.date, { steps: before });
    } else if (a.kind === "workout") {
      if (a.lifts.length) {
        // A finished workout: every set done, timed by what was said or about 3 minutes a set.
        const sets = a.lifts.reduce((n, l) => n + l.sets, 0);
        const durationSec = (a.minutes ?? Math.max(10, sets * 3)) * 60;
        const id = st.addWorkout({
          date: a.date,
          startedAt: Date.now() - durationSec * 1000,
          durationSec,
          exercises: a.lifts.map((l, i) => ({
            id: `${Date.now().toString(36)}-${i}`,
            name: l.name,
            sets: Array.from({ length: l.sets }, () => ({ reps: l.reps, weight: l.kg, done: true })),
          })),
        });
        undo = () => useStore.getState().removeWorkout(id);
      } else {
        // Walks, runs, sport and classes count as exercise minutes for the day.
        const before = st.days[a.date]?.activeMinutes;
        st.updateDay(a.date, { activeMinutes: (before ?? 0) + (a.minutes ?? 0) });
        undo = () => useStore.getState().updateDay(a.date, { activeMinutes: before });
      }
    } else {
      const before = st.days[a.date]?.sleepHours;
      st.updateDay(a.date, { sleepHours: a.hours });
      undo = () => useStore.getState().updateDay(a.date, { sleepHours: before });
    }
    update(m.id, { status: "logged" });
    offerUndo(`Logged ${what(a, u.fmt)}.`, () => {
      undo();
      update(m.id, { status: "pending" });
    });
  };

  if (a.status !== "pending") {
    const logged = a.status === "logged";
    return (
      <View style={styles.done} accessibilityLiveRegion="polite">
        <Ionicons name={logged ? "checkmark-circle" : "close"} size={18} color={logged ? c.success : c.inkSubtle} />
        <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
          {logged
            ? `Logged${a.kind === "food" ? ` to ${a.meal}` : ""} ${day}: ${what(a, u.fmt)}.`
            : "Not logged."}
        </Txt>
      </View>
    );
  }

  return (
    <View style={{ gap: SPACE.sm }}>
      {a.kind === "food" ? (
        <>
          <View style={[styles.items, { backgroundColor: c.raised }]}>
            {a.items.map((it, i) => (
              <View key={i} style={styles.item}>
                <Txt style={{ flex: 1 }} numberOfLines={2}>
                  {it.name}
                  <Txt tone="muted">{it.qty ? `  ${it.qty}` : ""}</Txt>
                </Txt>
                <Txt variant="captionStrong" num>
                  {formatNumber(it.kcal)} kcal
                </Txt>
              </View>
            ))}
            <View style={[styles.item, styles.total, { borderTopColor: c.hairline }]}>
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {formatNumber(a.kcal)} kcal
              </Txt>
              <Txt variant="caption" tone="muted">
                <Txt variant="caption" color={DATA.protein}>
                  ●
                </Txt>{" "}
                {Math.round(a.protein)} g protein · {Math.round(a.carbs)} g carbs · {Math.round(a.fat)} g fat
              </Txt>
            </View>
          </View>
          <Segmented scroll value={a.meal} onChange={(meal) => update(m.id, { meal })} options={MEAL_OPTIONS} />
        </>
      ) : a.kind === "workout" ? (
        <View style={[styles.items, { backgroundColor: c.raised }]}>
          {a.lifts.map((l, i) => (
            <View key={i} style={styles.item}>
              <Txt style={{ flex: 1 }} numberOfLines={1}>
                {l.name}
              </Txt>
              <Txt variant="captionStrong" num>
                {liftLine(l)}
              </Txt>
            </View>
          ))}
          {!a.lifts.length || a.minutes ? (
            <View style={[styles.item, a.lifts.length > 0 && [styles.total, { borderTopColor: c.hairline }]]}>
              <Txt style={{ flex: 1 }}>{a.lifts.length ? "Time" : (a.label ?? "Exercise")}</Txt>
              <Txt variant="captionStrong" num>
                {a.minutes} min
              </Txt>
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.buttons, { flexWrap: "wrap" }]}>
        <Button
          label={a.kind === "food" ? `Log to ${mealName(a.meal)}` : a.kind === "workout" && a.fromCoach ? "Log as done" : "Log it"}
          icon="add"
          size="sm"
          onPress={log}
          accessibilityLabel={`Log ${what(a, u.fmt)}${a.kind === "food" ? ` to ${a.meal}` : ""}`}
        />
        {a.kind === "workout" && a.fromCoach && a.lifts.length > 0 && (
          <Button
            label="Start in Train"
            icon="play"
            variant="secondary"
            size="sm"
            onPress={() => {
              useStore.getState().startPlanned(a.lifts.map((l) => ({ name: l.name, sets: l.sets, reps: String(l.reps) })));
              update(m.id, { status: "dismissed" });
              router.navigate("/train" as Href);
            }}
          />
        )}
        {a.kind === "food" && <Button label="Edit meal and macros" variant="secondary" size="sm" onPress={() => setEditing(true)} />}
        {a.kind === "workout" && a.lifts.length > 0 && <Button label="Edit workout" variant="secondary" size="sm" onPress={() => setEditing(true)} />}
        <Button label="Not now" variant="plain" size="sm" onPress={() => update(m.id, { status: "dismissed" })} />
      </View>
      {editing && a.kind === "food" && (
        <Sheet visible title="Edit meal and macros" onClose={() => setEditing(false)}>
          <MealDraftEditor name={a.name} items={a.items} onCancel={() => setEditing(false)} onApply={(name, items) => {
            update(m.id, { name, items, ...totalsFromItems(items) });
            setEditing(false);
          }} />
        </Sheet>
      )}
      {editing && a.kind === "workout" && (
        <LiftDraft lifts={a.lifts} onClose={() => setEditing(false)} onSave={(lifts) => {
          update(m.id, { lifts });
          setEditing(false);
        }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  items: { borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 8 },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 5 },
  total: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4, paddingTop: 8, flexWrap: "wrap" },
  buttons: { flexDirection: "row", alignItems: "center", gap: 8 },
  done: { flexDirection: "row", alignItems: "center", gap: 6 },
});
