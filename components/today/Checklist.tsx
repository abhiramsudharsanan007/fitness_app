// Today's checklist: goals tick themselves off as things are logged; a tap on
// one logs it. Habits and medicines are ticked by hand (lib/checklist.ts).
import { Href, router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { QuickKind } from "@/components/health/QuickLog";
import { Button, Card, IconButton, IconName, Meter, Row, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useChecklists } from "@/hooks/use-checklist";
import { useTheme } from "@/hooks/use-theme";
import { CheckItem, dayScore, toggleTick } from "@/lib/checklist";
import { todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";
import { ChecklistSheet } from "./ChecklistSheet";

const LOOK: Record<CheckItem["kind"], { icon: IconName; color: string }> = {
  training: { icon: "barbell", color: DATA.training },
  protein: { icon: "nutrition", color: DATA.protein },
  water: { icon: "water", color: DATA.water },
  sleep: { icon: "moon", color: DATA.sleep },
  steps: { icon: "footsteps", color: DATA.steps },
  meds: { icon: "medkit", color: DATA.carbs },
  habit: { icon: "sparkles", color: DATA.calories },
};

export function Checklist({ onLog }: { onLog: (k: QuickKind) => void }) {
  const { c } = useTheme();
  const today = todayKey();
  const [items] = useChecklists([today]);
  const addWater = useStore((s) => s.addWater);
  const [editing, setEditing] = useState(false);
  const { done, total } = dayScore(items);
  const all = total > 0 && done === total;

  const press = (i: CheckItem) => {
    if (i.kind === "training") router.navigate("/train");
    else if (i.kind === "protein") router.navigate("/food");
    else if (i.kind === "meds") router.navigate("/trends?view=health" as Href);
    else if (i.kind === "water" || i.kind === "sleep" || i.kind === "steps") {
      // Logged already: its history, where it can be changed.
      if (i.done) router.navigate(`/metric/${i.kind}` as Href);
      else onLog(i.kind);
    }
  };

  return (
    <Card style={{ gap: SPACE.sm, flexGrow: 1 }}>
      <Row justify="space-between" gap={SPACE.sm}>
        <View style={{ flex: 1 }}>
          <Txt variant="tagline">Today’s checklist</Txt>
          <Txt variant="caption" tone="muted" num accessibilityLiveRegion="polite">
            {all ? "All done. Nice work today." : total ? `${done} of ${total} done` : "Add something you want to do every day."}
          </Txt>
        </View>
        <IconButton icon="options-outline" label="Edit the checklist" onPress={() => setEditing(true)} />
      </Row>
      {total > 0 && <Meter value={done} max={total} color={c.primary} height={6} label={`${done} of ${total} done`} />}
      <View>
        {items.map((i) => (
          <CheckRow
            key={i.key}
            item={i}
            date={today}
            onPress={() => press(i)}
            action={i.kind === "water" && !i.done ? <Button label="+250 ml" accessibilityLabel="Add 250 ml of water" size="sm" variant="secondary" style={{ alignSelf: "center" }} onPress={() => addWater(250)} /> : undefined}
          />
        ))}
      </View>
      {!total && <Button label="Choose what to track" variant="secondary" onPress={() => setEditing(true)} />}
      {editing && <ChecklistSheet onClose={() => setEditing(false)} />}
    </Card>
  );
}

/** One line. Without `onPress`, only things ticked by hand can be tapped. */
export function CheckRow({ item: i, date, onPress, action }: { item: CheckItem; date: string; onPress?: () => void; action?: React.ReactNode }) {
  const { c } = useTheme();
  const updateDay = useStore((s) => s.updateDay);
  const look = LOOK[i.kind];
  const toggle = () => {
    if (!i.tick) return;
    const { field, id } = i.tick;
    updateDay(date, { [field]: toggleTick(useStore.getState().days[date]?.[field], id) });
  };
  const body = (
    <>
      <View style={[styles.icon, { backgroundColor: `${look.color}26` }]}>
        <Ionicons name={look.icon} size={17} color={look.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong" tone={i.done ? "muted" : "ink"}>
          {i.label}
        </Txt>
        {i.detail ? (
          <Txt variant="footnote" tone="muted" num>
            {i.detail}
          </Txt>
        ) : null}
      </View>
    </>
  );
  // Goals fill in by themselves, so theirs is a round mark; a square box is one to tap.
  const mark = (
    <View style={[styles.mark, { borderRadius: i.tick ? 8 : 13 }, i.done ? { backgroundColor: c.primary, borderColor: c.primary } : { borderColor: c.inkSubtle }]}>
      {i.done && <Ionicons name="checkmark" size={16} color={c.onPrimary} />}
    </View>
  );
  const label = `${i.label}${i.detail ? `: ${i.detail}` : ""}`;

  if (i.tick) {
    return (
      <Pressable onPress={toggle} accessibilityRole="checkbox" accessibilityState={{ checked: i.done }} aria-checked={i.done} accessibilityLabel={label} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
        {body}
        {mark}
      </Pressable>
    );
  }
  const full = `${label}${i.done ? ", done" : ""}`;
  if (!onPress) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={full} style={styles.row}>
        {body}
        {mark}
      </View>
    );
  }
  return (
    <Row gap={SPACE.sm}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={full} style={({ pressed }) => [styles.row, { flex: 1 }, pressed && { opacity: 0.6 }]}>
        {body}
        {!action && mark}
      </Pressable>
      {action}
    </Row>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, paddingVertical: 6 },
  icon: { width: 34, height: 34, borderRadius: RADIUS.md, alignItems: "center", justifyContent: "center" },
  mark: { width: 26, height: 26, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
