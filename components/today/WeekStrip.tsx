// The top of Today: this week as a mountain range, Monday first. Each day is
// as tall as the share of its checklist that got done, the sun climbs today's
// as things are ticked off, and a finished day gets a gold summit. Tapping a
// past day opens it. The one next step sits right under the scene.
import { ReactNode, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { RangeScene, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE, SUN } from "@/constants/theme";
import { useChecklists } from "@/hooks/use-checklist";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { useFirstShow, useTween } from "@/hooks/use-tween";
import { climbLine, dayScore } from "@/lib/checklist";
import { fromKey, todayKey } from "@/lib/date";
import { loggingStreak } from "@/lib/insight";
import { weekDates } from "@/lib/plan";
import { useStore } from "@/lib/store";
import { DaySheet } from "./DaySheet";

export function WeekStrip({ children }: { children?: ReactNode }) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const today = todayKey();
  const keys = useMemo(() => weekDates(today), [today]);
  const lists = useChecklists(keys);
  const meals = useStore((s) => s.meals);
  const streak = useMemo(() => loggingStreak(meals, today).days, [meals, today]);
  const [open, setOpen] = useState<string | null>(null);

  const scores = lists.map(dayScore);
  const active = keys.indexOf(today);
  const score = scores[active];
  // The first look of the session starts at first light and rises to where the day is.
  const opening = useFirstShow("today-sun");
  const [target, setTarget] = useState(opening ? 0 : score.progress);
  useEffect(() => setTarget(score.progress), [score.progress]);
  const light = useTween(target, 1100);
  const line = climbLine(score);

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.hairline }]}>
      <RangeScene
        id="week"
        height={isWide ? 270 : 236}
        active={active}
        light={light}
        peaks={keys.map((k, i) => ({ key: k, future: k > today, progress: i === active ? light : scores[i].progress }))}
      >
        <View style={styles.top}>
          <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
            <Txt variant="tagline" color="#ffffff" num>{line.title}</Txt>
            <Txt variant="caption" color="#ffffff">{line.body}</Txt>
          </View>
          {streak > 0 && (
            <View style={styles.streak} accessible accessibilityLabel={`${streak}-day logging streak`}>
              <Ionicons name="flame" size={15} color={SUN} />
              <Txt variant="captionStrong" color="#ffffff" num>{streak} {streak === 1 ? "day" : "days"}</Txt>
            </View>
          )}
        </View>
        <View style={styles.days}>
          {keys.map((k, i) => {
            const d = fromKey(k);
            const isToday = k === today;
            const future = k > today;
            const s = scores[i];
            const name = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
            const label = `${isToday ? "Today, " : ""}${name}: ${future ? "still to come" : s.total ? `${s.done} of ${s.total} done` : "nothing on the list"}`;
            const text = (lit = false) => (
              <View style={[styles.name, lit && styles.lit]}>
                <Txt variant={isToday ? "captionStrong" : "footnote"} color={isToday ? SUN : future ? "#a3b1c2" : "#dbe6f2"}>
                  {d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 3)}
                </Txt>
              </View>
            );
            // Today is already on the screen below, and later days have nothing to show.
            return isToday || future ? (
              <View key={k} accessible accessibilityRole="image" accessibilityLabel={label} style={styles.day}>{text()}</View>
            ) : (
              <Pressable key={k} onPress={() => setOpen(k)} accessibilityRole="button" accessibilityLabel={`${label}. Open`} style={styles.day}>
                {/* Only the day's name lights up, not the whole tall touch area over the scene. */}
                {({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => text(pressed || hovered)}
              </Pressable>
            );
          })}
        </View>
      </RangeScene>
      {children}
      {open && <DaySheet date={open} onClose={() => setOpen(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.xl, borderWidth: 1, overflow: "hidden" },
  top: { flexDirection: "row", alignItems: "flex-start", gap: SPACE.sm, padding: 18 },
  streak: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: RADIUS.pill, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: "#122b49" },
  days: { position: "absolute", left: 0, right: 0, bottom: 0, top: "38%", flexDirection: "row" },
  day: { flex: 1, alignItems: "center", justifyContent: "flex-end", paddingBottom: 4 },
  name: { borderRadius: RADIUS.pill, paddingHorizontal: 8, paddingVertical: 4 },
  lit: { backgroundColor: "rgba(255,255,255,0.16)" },
});
