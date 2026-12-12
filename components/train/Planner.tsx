// Train → This week: the workout plan. A strip of the 7 days with how each
// went, the chosen day's exercises as a checklist (a finished workout ticks
// them by itself), and a button to start today's session with them filled
// in. Without a plan: suggest a week, ask the coach, or build your own.
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Card, HelpLink, SectionTitle, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, RING, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { fromKey, relativeDay, todayKey } from "@/lib/date";
import {
  dayStatus,
  DayStatus,
  doneOn,
  hasPlan,
  isWorkout,
  planFor,
  planKey,
  toggleDone,
  weekAdherence,
  weekDates,
  WEEKDAYS,
  WEEKDAYS_SHORT,
} from "@/lib/plan";
import { useStore } from "@/lib/store";

import { CoachPlanSheet, DaySheet, SuggestSheet, WeekSheet } from "./PlanSheets";

const STATUS_LABEL: Record<DayStatus, string> = {
  rest: "rest day",
  none: "nothing planned",
  extra: "trained, not planned",
  done: "done",
  partial: "partly done",
  missed: "missed",
  today: "planned today",
  upcoming: "planned",
};

function DayPill({ date, status, selected, onPress }: { date: string; status: DayStatus; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const d = fromKey(date);
  const wd = (d.getDay() + 6) % 7;
  const today = date === todayKey();
  const mark =
    status === "done" || status === "extra" ? (
      <Ionicons name="checkmark" size={14} color="#16122e" />
    ) : status === "partial" ? (
      <Ionicons name="remove" size={14} color="#16122e" />
    ) : null;
  const dotBg =
    status === "done" || status === "partial" || status === "extra"
      ? RING.move
      : status === "missed"
        ? c.danger
        : status === "rest" || status === "none"
          ? "transparent"
          : c.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      aria-selected={selected}
      accessibilityLabel={`${WEEKDAYS[wd]} ${d.getDate()}${today ? ", today" : ""}: ${STATUS_LABEL[status]}`}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: selected ? c.raised : "transparent", borderColor: today ? c.primaryFocus : "transparent" },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Txt variant="footnote" tone={selected ? "ink" : "muted"}>
        {WEEKDAYS_SHORT[wd]}
      </Txt>
      <Txt variant="captionStrong" num>
        {d.getDate()}
      </Txt>
      <View
        style={[
          styles.dot,
          { backgroundColor: dotBg, borderColor: status === "rest" ? c.hairline : "transparent", borderWidth: status === "rest" ? 1 : 0 },
        ]}
      >
        {mark}
      </View>
    </Pressable>
  );
}

export function Planner() {
  const { c } = useTheme();
  const plan = useStore((s) => s.plan);
  const setPlan = useStore((s) => s.setPlan);
  const workouts = useStore((s) => s.workouts);
  const active = useStore((s) => s.activeWorkout);
  const startPlanned = useStore((s) => s.startPlanned);
  const today = todayKey();
  const [selected, setSelected] = useState(today);
  const [sheet, setSheet] = useState<null | "suggest" | "coach" | "week" | "day">(null);

  const dates = weekDates(today);
  const statuses = useMemo(() => dates.map((d) => dayStatus(plan, d, today, workouts)), [dates, plan, today, workouts]);
  const adherence = useMemo(() => weekAdherence(plan, today, workouts), [plan, today, workouts]);

  if (!hasPlan(plan)) {
    return (
      <Card>
        <SectionTitle title="Plan your week" />
        <Txt tone="muted">
          Decide your training days ahead and tick them off as you go. Finishing a workout ticks its exercises for you.
        </Txt>
        <View style={styles.actions}>
          <Button label="Suggest a week" icon="sparkles" onPress={() => setSheet("suggest")} />
          <Button label="Ask the coach" icon="chatbubble-ellipses-outline" variant="secondary" onPress={() => setSheet("coach")} />
          <Button label="Build my own" variant="plain" onPress={() => setSheet("week")} />
        </View>
        {sheet === "suggest" && <SuggestSheet onClose={() => setSheet(null)} />}
        {sheet === "coach" && <CoachPlanSheet onClose={() => setSheet(null)} />}
        {sheet === "week" && <WeekSheet onClose={() => setSheet(null)} />}
      </Card>
    );
  }

  const day = planFor(plan, selected);
  const ticked = doneOn(plan, selected, workouts);
  // Ticked by a saved workout: shown as done and not untickable by hand.
  const logged = doneOn({ ...plan, done: {} }, selected, workouts);
  const isToday = selected === today;
  const future = selected > today;
  const status = statuses[dates.indexOf(selected)]?.status;

  return (
    <Card>
      <SectionTitle
        title="This week"
        detail={
          adherence.planned
            ? `${adherence.score % 1 ? adherence.score.toFixed(1) : adherence.score} of ${adherence.planned} planned day${adherence.planned === 1 ? "" : "s"} done so far`
            : "Your planned days, ticked as you train"
        }
        action={<Button label="Edit week" variant="plain" onPress={() => setSheet("week")} />}
      />
      <View style={styles.strip} accessibilityRole="tablist">
        {dates.map((d, i) => (
          <DayPill key={d} date={d} status={statuses[i].status} selected={d === selected} onPress={() => setSelected(d)} />
        ))}
      </View>

      <View style={[styles.day, { backgroundColor: c.raised }]}>
        <View style={styles.dayHead}>
          <View style={{ flex: 1 }}>
            <Txt variant="footnote" tone="muted">
              {relativeDay(selected)}
            </Txt>
            <Txt variant="bodyStrong">{!day ? "Nothing planned" : day.rest ? "Rest day" : day.title}</Txt>
          </View>
          <Button label="Change" variant="plain" size="sm" onPress={() => setSheet("day")} />
        </View>

        {isWorkout(day) ? (
          <>
            {day.exercises.map((e) => {
              const key = planKey(e.name);
              const on = ticked.has(key);
              const locked = future || logged.has(key);
              return (
                <Pressable
                  key={e.name}
                  onPress={() => !locked && setPlan((p) => toggleDone(p, selected, e.name))}
                  disabled={locked}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, disabled: locked }}
                  aria-checked={on}
                  accessibilityLabel={`${e.name}, ${e.sets} sets of ${e.reps}${logged.has(key) ? ", done in your workout" : ""}`}
                  style={({ pressed }) => [styles.ex, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons
                    name={on ? "checkbox" : "square-outline"}
                    size={22}
                    color={on ? RING.move : future ? c.hairline : c.inkSubtle}
                  />
                  <Txt style={[{ flex: 1 }, on && { textDecorationLine: "line-through", opacity: 0.7 }]}>{e.name}</Txt>
                  <Txt variant="caption" tone="muted" num>
                    {e.sets} × {e.reps}
                  </Txt>
                </Pressable>
              );
            })}
            {isToday && status !== "done" && !active && (
              <Button
                label="Start this workout"
                icon="play"
                onPress={() => startPlanned(day.exercises.filter((e) => !ticked.has(planKey(e.name))), day.title)}
                style={{ marginTop: SPACE.sm }}
              />
            )}
            {status === "missed" && (
              <Txt variant="caption" tone="muted">Missed this session? Tick the exercises you did, or use Change to update the day.</Txt>
            )}
          </>
        ) : status === "extra" ? (
          <Txt variant="caption" tone="muted">
            You trained this day too. Extra sessions don&apos;t change your plan.
          </Txt>
        ) : day?.rest ? (
          <Txt variant="caption" tone="muted">
            Recovery is when muscles grow. A walk or some stretching is plenty.
          </Txt>
        ) : (
          <Txt variant="caption" tone="muted">
            Tap Change to plan a session or a rest day.
          </Txt>
        )}
      </View>
      <View style={styles.actions}>
        <Button label="Ask the coach" icon="chatbubble-ellipses-outline" variant="secondary" size="sm" onPress={() => setSheet("coach")} />
      </View>
      <View style={{ flexDirection: "row", marginTop: SPACE.xs }}>
        <HelpLink topic="plan" />
      </View>

      {sheet === "week" && <WeekSheet onClose={() => setSheet(null)} />}
      {sheet === "day" && <DaySheet date={selected} onClose={() => setSheet(null)} />}
      {sheet === "suggest" && <SuggestSheet onClose={() => setSheet(null)} />}
      {sheet === "coach" && <CoachPlanSheet onClose={() => setSheet(null)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: SPACE.md, alignItems: "center" },
  strip: { flexDirection: "row", justifyContent: "space-between", marginTop: SPACE.xs, marginBottom: SPACE.sm },
  pill: { alignItems: "center", gap: 3, paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1.5, flex: 1, marginHorizontal: 1 },
  dot: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  day: { borderRadius: RADIUS.lg, padding: SPACE.md, gap: 4 },
  dayHead: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  ex: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
});
