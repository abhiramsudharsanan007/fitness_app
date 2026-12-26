// Edit the checklist: which goals are on it, and the user's own habits.
import { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";

import { Button, Field, IconButton, Row, Sheet, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { AUTO_ITEMS, ChecklistSettings, cleanChecklist, Habit, HABIT_LENGTH, MAX_HABITS, withHabit } from "@/lib/checklist";
import { todayKey } from "@/lib/date";
import { hasNutritionTargets } from "@/lib/health";
import { useStore } from "@/lib/store";
import { offerUndo } from "@/lib/undo";

const IDEAS = ["Stretch for 10 minutes", "Walk after dinner", "Read 10 pages", "No sugary drinks"];

const save = (patch: ChecklistSettings) => {
  const { settings, setSettings } = useStore.getState();
  setSettings({ checklist: { ...cleanChecklist(settings.checklist), ...patch } });
};

export function ChecklistSheet({ onClose }: { onClose: () => void }) {
  const { c } = useTheme();
  const saved = useStore((s) => s.settings.checklist);
  const nutrition = useStore((s) => hasNutritionTargets(s.profile));
  const { off, habits } = cleanChecklist(saved);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const full = habits.length >= MAX_HABITS;

  const add = (text: string) => {
    const next = withHabit(habits, text, `h${Date.now().toString(36)}`, todayKey());
    if (!next) return setError(text.trim() ? "That one’s already on your list." : "Type a habit first.");
    save({ habits: next });
    setName("");
    setError("");
  };
  const remove = (h: Habit) => {
    const at = habits.indexOf(h);
    save({ habits: habits.filter((x) => x.id !== h.id) });
    offerUndo(`${h.name} removed`, () => {
      const now = cleanChecklist(useStore.getState().settings.checklist).habits;
      if (!now.some((x) => x.id === h.id)) save({ habits: [...now.slice(0, at), h, ...now.slice(at)] });
    });
  };
  const ideas = IDEAS.filter((i) => !habits.some((h) => h.name.toLowerCase() === i.toLowerCase()));

  return (
    <Sheet visible onClose={onClose} title="Edit checklist" footer={<Button label="Done" full onPress={onClose} />}>
      <Txt variant="bodyStrong">Your habits</Txt>
      {habits.length > 0 && (
        <View style={[styles.list, { backgroundColor: c.raised }]}>
          {habits.map((h, i) => (
            <View key={h.id} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }]}>
              <Txt style={{ flex: 1 }}>{h.name}</Txt>
              <IconButton icon="close" label={`Remove ${h.name}`} size={36} onPress={() => remove(h)} />
            </View>
          ))}
        </View>
      )}
      {full ? (
        <Txt variant="caption" tone="muted">
          That’s the most the list holds ({MAX_HABITS}). Remove one to add another.
        </Txt>
      ) : (
        <>
          <Field
            label="Add a habit"
            value={name}
            onChangeText={(t) => {
              setName(t);
              setError("");
            }}
            placeholder="Something to do every day"
            maxLength={HABIT_LENGTH}
            returnKeyType="done"
            onSubmitEditing={() => add(name)}
            error={error || undefined}
          />
          <Row gap={SPACE.xs} wrap>
            <Button label="Add habit" size="sm" icon="add" onPress={() => add(name)} />
            {!name && ideas.map((i) => <Button key={i} label={i} accessibilityLabel={`Add ${i}`} size="sm" variant="secondary" onPress={() => add(i)} />)}
          </Row>
        </>
      )}
      <Txt variant="bodyStrong" style={{ marginTop: SPACE.sm }}>
        Ticks itself off
      </Txt>
      <View style={[styles.list, { backgroundColor: c.raised }]}>
        {AUTO_ITEMS.filter((a) => nutrition || a.key !== "protein").map((a, i) => (
          <View key={a.key} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }]}>
            <View style={{ flex: 1 }}>
              <Txt>{a.label}</Txt>
              <Txt variant="footnote" tone="muted">
                {a.key === "meds" ? "Tick them on the list. Add yours in Progress → Health" : a.hint}
              </Txt>
            </View>
            <Switch
              value={!off.includes(a.key)}
              accessibilityLabel={`${a.label} on the checklist`}
              trackColor={{ true: c.primary, false: c.track }}
              thumbColor="#ffffff"
              {...({ activeThumbColor: "#ffffff" } as object)}
              onValueChange={(on) => save({ off: on ? off.filter((k) => k !== a.key) : [...off, a.key] })}
            />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: RADIUS.lg, paddingHorizontal: SPACE.md },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, minHeight: 52 },
});
