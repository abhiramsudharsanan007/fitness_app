// The weekly check-in (lib/weekly.ts): the week in four numbers, what went
// well, and one thing to try next week, which can join the daily checklist.
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useShallow } from "zustand/react/shallow";

import { Button, Row, Sheet, Stat, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, RADIUS, RING, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { cleanChecklist, MAX_HABITS, withHabit } from "@/lib/checklist";
import { formatNumber, fromKey, todayKey } from "@/lib/date";
import { hasNutritionTargets } from "@/lib/health";
import { useStore } from "@/lib/store";
import { weekRecap } from "@/lib/weekly";
import { LevelRow } from "./LevelCard";

const short = (k: string) => fromKey(k).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function WeekRecapSheet({ monday, onClose }: { monday: string; onClose: () => void }) {
  const { c } = useTheme();
  const data = useStore(useShallow((s) => ({ meals: s.meals, days: s.days, workouts: s.workouts, targets: s.targets, plan: s.plan, nutrition: hasNutritionTargets(s.profile) })));
  const r = useMemo(() => weekRecap(monday, { ...data, today: todayKey() }), [monday, data]);
  const checklist = useStore((s) => s.settings.checklist);
  const habits = cleanChecklist(checklist).habits;
  const [error, setError] = useState("");
  const { focus } = r;
  const onList = !!focus.habit && habits.some((h) => h.name.toLowerCase() === focus.habit!.toLowerCase());

  const addHabit = () => {
    const next = withHabit(habits, focus.habit!, `h${Date.now().toString(36)}`, todayKey());
    if (!next) return setError(habits.length >= MAX_HABITS ? `Your checklist already has ${MAX_HABITS} habits. Remove one first.` : "That one's already on your list.");
    const { settings, setSettings } = useStore.getState();
    setSettings({ checklist: { ...cleanChecklist(settings.checklist), habits: next } });
  };

  return (
    <Sheet visible onClose={onClose} title="Your week" footer={<Button label="Done" full size="lg" onPress={onClose} />}>
      <Txt variant="caption" tone="muted">{short(r.keys[0])} to {short(r.keys[6])}</Txt>
      <View style={styles.stats}>
        <View style={styles.stat}><Stat size="metricSm" value={r.planned ? `${r.plannedDone}/${r.planned}` : String(r.workouts)} label={r.planned ? "Planned workouts" : "Workouts"} color={DATA.training} /></View>
        <View style={styles.stat}><Stat size="metricSm" value={`${r.foodDays}/7`} label="Days food logged" color={DATA.calories} /></View>
        <View style={styles.stat}><Stat size="metricSm" value={r.sleepAvg === null ? "–" : formatNumber(r.sleepAvg, 1)} unit={r.sleepAvg === null ? undefined : "h"} label="Average sleep" color={DATA.sleep} /></View>
        <View style={styles.stat}><Stat size="metricSm" value={`+${formatNumber(r.points)}`} label="Points" color={c.primary} /></View>
      </View>
      {r.wins.length > 0 && (
        <View style={{ gap: SPACE.xs }}>
          <Txt variant="bodyStrong">What went well</Txt>
          {r.wins.map((w) => (
            <Row key={w} gap={10} align="flex-start">
              <Ionicons name="checkmark-circle" size={20} color={RING.move} />
              <Txt style={{ flex: 1 }}>{w}</Txt>
            </Row>
          ))}
        </View>
      )}
      <View style={[styles.focus, { backgroundColor: c.raised }]}>
        <Txt variant="captionStrong" tone="muted">One thing for the week ahead</Txt>
        <Txt variant="tagline">{focus.title}</Txt>
        <Txt tone="muted">{focus.body}</Txt>
        {focus.habit && <Button label={onList ? "On your checklist" : "Add to my checklist"} icon={onList ? "checkmark" : "add"} variant="secondary" size="sm" disabled={onList} onPress={addHabit} style={styles.action} />}
        {focus.go && <Button label={focus.go.label} variant="secondary" size="sm" style={styles.action} onPress={() => { onClose(); router.navigate(focus.go!.to); }} />}
        {error ? <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">{error}</Txt> : null}
      </View>
      <LevelRow />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: "row", flexWrap: "wrap", rowGap: SPACE.md },
  stat: { flexBasis: "50%" },
  focus: { borderRadius: RADIUS.lg, padding: SPACE.md, gap: SPACE.xs },
  action: { alignSelf: "flex-start", marginTop: SPACE.xs },
});
