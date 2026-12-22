// The top of Today: this week, Monday first, each day ringed by how much of
// its checklist got done, with the logging streak above. Tapping a past day
// opens what was done then.
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Row, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useChecklists } from "@/hooks/use-checklist";
import { useTween } from "@/hooks/use-tween";
import { dayScore, DayScore } from "@/lib/checklist";
import { fromKey, todayKey } from "@/lib/date";
import { loggingStreak } from "@/lib/insight";
import { weekDates } from "@/lib/plan";
import { useStore } from "@/lib/store";
import { DaySheet } from "./DaySheet";

const SIZE = 38;
const STROKE = 3.5;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

export function WeekStrip() {
  const today = todayKey();
  const keys = useMemo(() => weekDates(today), [today]);
  const lists = useChecklists(keys);
  const meals = useStore((s) => s.meals);
  const streak = useMemo(() => loggingStreak(meals, today).days, [meals, today]);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <View style={{ gap: 10 }}>
      <Row justify="space-between">
        <Txt variant="captionStrong" tone="muted">
          This week
        </Txt>
        {streak > 0 && (
          <Row gap={4}>
            <Ionicons name="flame" size={16} color={DATA.calories} />
            <Txt variant="captionStrong" num>
              {streak}-day logging streak
            </Txt>
          </Row>
        )}
      </Row>
      <View style={styles.row}>
        {keys.map((k, i) => (
          <Day key={k} date={k} today={today} score={dayScore(lists[i])} onOpen={() => setOpen(k)} />
        ))}
      </View>
      {open && <DaySheet date={open} onClose={() => setOpen(null)} />}
    </View>
  );
}

function Day({ date, today, score, onOpen }: { date: string; today: string; score: DayScore; onOpen: () => void }) {
  const { c } = useTheme();
  const d = fromKey(date);
  const isToday = date === today;
  const future = date > today;
  const p = useTween(future ? 0 : score.progress, 450);
  const full = !future && score.total > 0 && score.done === score.total;
  const name = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const status = future ? "still to come" : score.total ? `${score.done} of ${score.total} done` : "nothing on the list";
  const label = `${isToday ? "Today, " : ""}${name}: ${status}`;

  const body = (
    <>
      <Txt variant="footnote" tone={isToday ? "ink" : "muted"} style={isToday && { fontWeight: "700" }}>
        {d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 3)}
      </Txt>
      <View style={styles.ring}>
        <Svg width={SIZE} height={SIZE} style={styles.arc}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.track} strokeWidth={STROKE} fill={full ? c.primary : "none"} />
          {p > 0.01 && <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.primary} strokeWidth={STROKE} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - Math.min(1, p))} />}
        </Svg>
        <Txt variant="captionStrong" num color={full ? c.onPrimary : future ? c.inkMuted : c.ink}>
          {d.getDate()}
        </Txt>
      </View>
    </>
  );
  // Today is already on the screen below, and later days have nothing to show.
  if (isToday || future) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.day, isToday && { backgroundColor: c.surface }]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${label}. Open`} style={({ pressed }) => [styles.day, pressed && { opacity: 0.6 }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 2 },
  day: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 8, borderRadius: RADIUS.lg },
  ring: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  arc: { position: "absolute", transform: [{ rotate: "-90deg" }] },
});
