// One exercise in the workout in progress: its sets, with weight, reps and a
// tick for each. Ticking a set starts the rest timer.
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Card, IconButton, Txt } from "@/components/ui";
import { font, RADIUS, SPACE, TABULAR, TYPE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber } from "@/lib/date";
import { ExerciseEntry, useStore } from "@/lib/store";

const tap = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/** A number box that keeps what's typed ("2." mid-typing) while reporting the number. */
function NumberCell({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { c } = useTheme();
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => setText(value ? String(value) : ""), [value]);
  return (
    <TextInput
      value={text}
      onChangeText={(t) => {
        setText(t);
        const n = parseFloat(t.replace(",", "."));
        onChange(Number.isFinite(n) ? n : 0);
      }}
      keyboardType="decimal-pad"
      placeholder="0"
      placeholderTextColor={c.inkSubtle}
      accessibilityLabel={label}
      selectTextOnFocus
      style={[
        TYPE.bodyStrong,
        TABULAR,
        styles.numCell,
        { color: c.ink, backgroundColor: c.raised, borderColor: c.hairline },
        Platform.OS === "web" && ({ outlineColor: c.primaryFocus } as object),
      ]}
    />
  );
}

export function ExerciseCard({ ex, onRest }: { ex: ExerciseEntry; onRest: () => void }) {
  const { c } = useTheme();
  const updateSet = useStore((s) => s.updateSet);
  const addSet = useStore((s) => s.addSet);
  const removeSet = useStore((s) => s.removeSet);
  const removeExercise = useStore((s) => s.removeExercise);
  const vol = ex.sets.reduce((a, s) => a + (s.done ? s.reps * s.weight : 0), 0);

  return (
    <Card>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Txt variant="tagline">{ex.name}</Txt>
          <Txt variant="caption" tone="muted" num>
            {ex.sets.filter((s) => s.done).length} of {ex.sets.length} sets done{vol ? `, ${formatNumber(vol)} kg` : ""}
          </Txt>
        </View>
        <IconButton icon="trash-outline" label={`Remove ${ex.name}`} size={36} onPress={() => removeExercise(ex.id)} />
      </View>

      <View style={styles.setHeader}>
        {["Set", "kg", "Reps"].map((h, i) => (
          <Txt key={h} variant="footnote" tone="subtle" style={i === 0 ? styles.colSet : styles.colNum}>
            {h}
          </Txt>
        ))}
        <View style={styles.colDone} />
      </View>

      {ex.sets.map((set, i) => (
        <View key={i} style={[styles.setRow, set.done && { backgroundColor: c.raised }]}>
          <Pressable
            onLongPress={() => removeSet(ex.id, i)}
            accessibilityRole="button"
            accessibilityLabel={`Set ${i + 1}`}
            accessibilityHint="Long press to delete this set"
            style={styles.colSet}
          >
            <Txt variant="bodyStrong" tone={set.done ? "ink" : "subtle"} num>
              {i + 1}
            </Txt>
          </Pressable>
          <View style={styles.colNum}>
            <NumberCell value={set.weight} label={`Set ${i + 1} weight in kg`} onChange={(n) => updateSet(ex.id, i, { weight: n })} />
          </View>
          <View style={styles.colNum}>
            <NumberCell value={set.reps} label={`Set ${i + 1} reps`} onChange={(n) => updateSet(ex.id, i, { reps: Math.round(n) })} />
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: set.done }}
            accessibilityLabel={`Mark set ${i + 1} done`}
            onPress={() => {
              tap();
              updateSet(ex.id, i, { done: !set.done });
              if (!set.done) onRest();
            }}
            hitSlop={8}
            style={({ pressed }) => [
              styles.check,
              set.done ? { backgroundColor: c.primary, borderColor: c.primary } : { borderColor: c.inkSubtle },
              pressed && { transform: [{ scale: 0.9 }] },
            ]}
          >
            {set.done && <Ionicons name="checkmark" size={18} color={c.onPrimary} />}
          </Pressable>
        </View>
      ))}
      <Button label="Add set" icon="add" variant="plain" onPress={() => addSet(ex.id)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: SPACE.sm },
  setHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6, marginBottom: 4 },
  setRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 5, paddingHorizontal: 6, borderRadius: RADIUS.md },
  colSet: { width: 32 },
  colNum: { flex: 1 },
  colDone: { width: 32 },
  numCell: { borderWidth: 1, borderRadius: RADIUS.sm, paddingVertical: 8, paddingHorizontal: 10, textAlign: "center", minHeight: 40, ...font(600) },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
