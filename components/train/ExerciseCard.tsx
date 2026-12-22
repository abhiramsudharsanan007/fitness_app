// One exercise in the workout in progress: its sets, with weight, reps and a
// tick for each. Ticking a set starts the rest timer. Above the sets, the
// lifting coach (lib/overload) says what to aim for today; barbell lifts also
// get warm-ups and the plates for each side. A set that beats the best ever
// logged gets a "New best" mark.
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Card, IconButton, Txt } from "@/components/ui";
import { font, RADIUS, SPACE, TABULAR, TYPE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber } from "@/lib/date";
import { bestE1rm, formatSets, isBarbell, lastSession, platesPerSide, suggestNext, warmUps } from "@/lib/overload";
import { e1rm } from "@/lib/records";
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
        // No line height on inputs: Android clips the digits when it's set.
        { color: c.ink, backgroundColor: c.raised, borderColor: c.hairline, lineHeight: undefined },
        Platform.OS === "web" && ({ outlineColor: c.primaryFocus } as object),
      ]}
    />
  );
}

/** "60 × 10", "12 reps" without weight, or "45 s". */
const lastText = (s: { reps: number; weight: number; durationSec?: number }) =>
  s.durationSec !== undefined ? `${s.durationSec} s` : s.weight ? `${formatNumber(s.weight, 1)} × ${s.reps}` : `${s.reps} reps`;

export function ExerciseCard({ ex, onRest, onGuide }: { ex: ExerciseEntry; onRest: () => void; onGuide: () => void }) {
  const { c } = useTheme();
  const updateSet = useStore((s) => s.updateSet);
  const addSet = useStore((s) => s.addSet);
  const removeSet = useStore((s) => s.removeSet);
  const removeExercise = useStore((s) => s.removeExercise);
  const setSets = useStore((s) => s.setSets);
  const workouts = useStore((s) => s.workouts);
  const vol = ex.sets.reduce((a, s) => a + (s.done ? s.reps * s.weight : 0), 0);

  const timed = ex.sets.some((set) => set.durationSec !== undefined);
  const next = useMemo(() => timed ? null : suggestNext(ex.name, workouts), [ex.name, timed, workouts]);
  const last = useMemo(() => lastSession(ex.name, workouts), [ex.name, workouts]);
  const record = useMemo(() => bestE1rm(ex.name, workouts), [ex.name, workouts]);
  const started = ex.sets.some((s) => s.done);
  const differs = !!next && (next.sets.length !== ex.sets.length || next.sets.some((p, i) => p.weight !== ex.sets[i].weight || p.reps !== ex.sets[i].reps));
  const bar = isBarbell(ex.name);
  const current = (ex.sets.find((s) => !s.done) ?? ex.sets[ex.sets.length - 1])?.weight ?? 0;
  const plates = bar && current > 0 ? platesPerSide(current) : null;
  const warm = bar && !started ? warmUps(Math.max(0, ...ex.sets.map((s) => s.weight))) : [];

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
      <Button label="Demo and rep counter" accessibilityLabel={`Demo and rep counter for ${ex.name}`} icon="play" variant="pearl" size="sm" onPress={onGuide} />

      {(next || plates || warm.length > 0) && (
        <View style={[styles.coach, { backgroundColor: c.raised }]}>
          {next && (
            <View style={{ gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name={next.kind === "deload" ? "refresh" : "trending-up"} size={15} color={c.primary} />
                <Txt variant="captionStrong" num style={{ flex: 1 }}>
                  Today: {formatSets(next.sets)}
                </Txt>
                {differs && !started && <Button label="Use these" size="sm" variant="plain" onPress={() => setSets(ex.id, next.sets)} />}
              </View>
              <Txt variant="footnote" tone="muted">
                {next.note}
              </Txt>
            </View>
          )}
          {warm.length > 0 && (
            <Txt variant="footnote" tone="muted" num>
              Warm up: {warm.map((w) => `${w.weight}×${w.reps}`).join(", ")}
            </Txt>
          )}
          {plates && (
            <Txt variant="footnote" tone="muted" num accessibilityLabel={`Plates for ${current} kg: ${plates.length ? plates.join(", ") : "none"} on each side of a 20 kg bar`}>
              {current} kg: {plates.length ? `${plates.join(" + ")} each side` : "empty bar"} (20 kg bar)
            </Txt>
          )}
        </View>
      )}

      <View style={styles.setHeader}>
        <Txt variant="footnote" tone="subtle" style={styles.colSet}>Set</Txt>
        {last.length > 0 && <Txt variant="footnote" tone="subtle" style={styles.colLast}>Last time</Txt>}
        <Txt variant="footnote" tone="subtle" center style={styles.colNum}>kg</Txt>
        <Txt variant="footnote" tone="subtle" center style={styles.colNum}>{timed ? "Seconds" : "Reps"}</Txt>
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
            {set.done && record > 0 && e1rm(set.weight, set.reps) > record + 0.01 && (
              <View accessibilityLabel="New best" style={styles.best}>
                <Ionicons name="trophy" size={11} color="#f0b44c" />
              </View>
            )}
          </Pressable>
          {last.length > 0 && (
            <Txt variant="caption" tone="muted" num style={styles.colLast} accessibilityLabel={last[i] ? `Last time: ${lastText(last[i])}` : "No set like this last time"}>
              {last[i] ? lastText(last[i]) : "–"}
            </Txt>
          )}
          <View style={styles.colNum}>
            <NumberCell value={set.weight} label={`Set ${i + 1} weight in kg`} onChange={(n) => updateSet(ex.id, i, { weight: n })} />
          </View>
          <View style={styles.colNum}>
              <NumberCell value={set.durationSec ?? set.reps} label={`Set ${i + 1} ${set.durationSec !== undefined ? "seconds" : "reps"}`}
                onChange={(n) => updateSet(ex.id, i, set.durationSec !== undefined ? { durationSec: Math.max(1, Math.round(n)) } : { reps: Math.round(n) })} />
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: set.done }} aria-checked={set.done}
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
  colSet: { width: 32, flexDirection: "row", alignItems: "center" },
  coach: { borderRadius: RADIUS.md, padding: 12, gap: 6, marginTop: SPACE.sm, marginBottom: SPACE.sm },
  best: { marginLeft: 2 },
  colNum: { flex: 1, minWidth: 0 },
  colLast: { width: 66 },
  colDone: { width: 32 },
  numCell: { borderWidth: 1, borderRadius: RADIUS.sm, paddingVertical: 8, paddingHorizontal: 10, textAlign: "center", minHeight: 40, ...font(600) },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
