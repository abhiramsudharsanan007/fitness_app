import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";

import { ExerciseList } from "@/components/train/ExerciseList";
import {
  BarChart,
  Button,
  Card,
  Cell,
  EmptyState,
  Grid,
  IconButton,
  Screen,
  SectionTitle,
  Segmented,
  Sheet,
  Stat,
  StickyBar,
  Txt,
} from "@/components/ui";
import { DATA, font, RADIUS, SPACE, TABULAR, TYPE } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { formatDuration, formatNumber, lastNDays, relativeDay, shortDay } from "@/lib/date";
import { completedSets, workoutVolume } from "@/lib/health";
import { ExerciseEntry, useStore, Workout } from "@/lib/store";

const REST_OPTIONS = [
  { value: 60, label: "1:00" },
  { value: 90, label: "1:30" },
  { value: 120, label: "2:00" },
  { value: 180, label: "3:00" },
];

const tap = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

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
        { color: c.ink, backgroundColor: c.canvas, borderColor: c.hairline },
        Platform.OS === "web" && ({ outlineColor: c.primaryFocus } as object),
      ]}
    />
  );
}

function ExerciseCard({ ex, onRest }: { ex: ExerciseEntry; onRest: () => void }) {
  const { c } = useTheme();
  const updateSet = useStore((s) => s.updateSet);
  const addSet = useStore((s) => s.addSet);
  const removeSet = useStore((s) => s.removeSet);
  const removeExercise = useStore((s) => s.removeExercise);
  const vol = ex.sets.reduce((a, s) => a + (s.done ? s.reps * s.weight : 0), 0);

  return (
    <Card>
      <View style={styles.exHead}>
        <View style={{ flex: 1 }}>
          <Txt variant="tagline">{ex.name}</Txt>
          <Txt variant="caption" tone="muted" num>
            {ex.sets.filter((s) => s.done).length} of {ex.sets.length} sets done{vol ? `, ${formatNumber(vol)} kg` : ""}
          </Txt>
        </View>
        <IconButton icon="trash-outline" label={`Remove ${ex.name}`} size={36} onPress={() => removeExercise(ex.id)} />
      </View>

      <View style={styles.setHeader}>
        <Txt variant="footnote" tone="subtle" style={styles.colSet}>
          Set
        </Txt>
        <Txt variant="footnote" tone="subtle" style={styles.colNum}>
          kg
        </Txt>
        <Txt variant="footnote" tone="subtle" style={styles.colNum}>
          Reps
        </Txt>
        <View style={styles.colDone} />
      </View>

      {ex.sets.map((set, i) => (
        <View key={i} style={[styles.setRow, set.done && { backgroundColor: c.canvas }]}>
          <Pressable
            onLongPress={() => removeSet(ex.id, i)}
            accessibilityLabel={`Set ${i + 1}. Long press to delete.`}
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

function HistoryItem({ w }: { w: Workout }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const removeWorkout = useStore((s) => s.removeWorkout);
  return (
    <View>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.histRow, pressed && { opacity: 0.6 }]}
      >
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {w.exercises.map((e) => e.name).join(", ")}
          </Txt>
          <Txt variant="caption" tone="muted" num>
            {relativeDay(w.date)}, {formatDuration(w.durationSec)}, {completedSets(w.exercises)} sets
          </Txt>
        </View>
        <Txt variant="bodyStrong" num>
          {formatNumber(w.volume)}
          <Txt variant="caption" tone="muted">
            {" "}
            kg
          </Txt>
        </Txt>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={c.inkSubtle} />
      </Pressable>
      {open && (
        <View style={styles.histDetail}>
          {w.exercises.map((e) => (
            <View key={e.id} style={{ flexDirection: "row", gap: 12 }}>
              <Txt variant="caption" style={{ flex: 1 }}>
                {e.name}
              </Txt>
              <Txt variant="caption" tone="muted" num>
                {e.sets.map((s) => `${s.weight}×${s.reps}`).join("  ")}
              </Txt>
            </View>
          ))}
          <Button label="Delete workout" variant="plain" destructive onPress={() => removeWorkout(w.id)} />
        </View>
      )}
    </View>
  );
}

export default function Train() {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const active = useStore((s) => s.activeWorkout);
  const workouts = useStore((s) => s.workouts);
  const startWorkout = useStore((s) => s.startWorkout);
  const addExercise = useStore((s) => s.addExercise);
  const finishWorkout = useStore((s) => s.finishWorkout);
  const discardWorkout = useStore((s) => s.discardWorkout);

  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState<"finish" | "discard" | null>(null);
  const [restSec, setRestSec] = useState(90);
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [saved, setSaved] = useState<Workout | null>(null);

  const now = useNow(!!active);
  const restLeft = restEndsAt ? Math.max(0, Math.round((restEndsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (restEndsAt && restLeft === 0) {
      setRestEndsAt(null);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [restLeft, restEndsAt]);

  const week = lastNDays(7);
  const weekWorkouts = useMemo(() => workouts.filter((w) => week.includes(w.date)), [workouts, week]);
  const history = useMemo(() => [...workouts].reverse().slice(0, 20), [workouts]);

  const liveVolume = active ? workoutVolume(active.exercises) : 0;
  const liveSets = active ? completedSets(active.exercises) : 0;

  // ── Active session ─────────────────────────
  if (active) {
    return (
      <Screen
        title="Workout"
        subtitle={`Started ${new Date(active.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
        action={<Button label="Discard" variant="plain" destructive onPress={() => setConfirm("discard")} />}
        footer={
          <StickyBar>
            {restEndsAt ? (
              <>
                <View style={{ flex: 1 }}>
                  <Txt variant="caption" tone="muted">
                    Rest
                  </Txt>
                  <Txt variant="metricSm" num accessibilityLiveRegion="polite">
                    {formatDuration(restLeft)}
                  </Txt>
                </View>
                <Button label="+30 s" variant="pearl" size="sm" onPress={() => setRestEndsAt((t) => (t ?? Date.now()) + 30000)} />
                <Button label="Skip rest" onPress={() => setRestEndsAt(null)} />
              </>
            ) : (
              <>
                <View style={{ flex: 1, flexDirection: "row", gap: SPACE.lg }}>
                  <View>
                    <Txt variant="caption" tone="muted">
                      Time
                    </Txt>
                    <Txt variant="metricSm" num>
                      {formatDuration(Math.round((now - active.startedAt) / 1000))}
                    </Txt>
                  </View>
                  <View>
                    <Txt variant="caption" tone="muted">
                      Volume
                    </Txt>
                    <Txt variant="metricSm" num>
                      {formatNumber(liveVolume)} kg
                    </Txt>
                  </View>
                </View>
                <Button label="Finish" onPress={() => setConfirm("finish")} />
              </>
            )}
          </StickyBar>
        }
      >
        <View style={{ gap: SPACE.md }}>
          {active.exercises.length === 0 ? (
            <Card>
              <EmptyState
                icon="barbell-outline"
                title="Add your first exercise"
                body="Pick from the library. Sets you did last time are filled in for you."
                action={<Button label="Add exercise" icon="add" onPress={() => setPicker(true)} />}
              />
            </Card>
          ) : (
            <Grid>
              {active.exercises.map((ex) => (
                <Cell key={ex.id}>
                  <ExerciseCard ex={ex} onRest={() => setRestEndsAt(Date.now() + restSec * 1000)} />
                </Cell>
              ))}
            </Grid>
          )}
          {active.exercises.length > 0 && <Button label="Add exercise" icon="add" variant="secondary" onPress={() => setPicker(true)} />}

          <View style={{ gap: 6, marginTop: SPACE.sm }}>
            <Txt variant="captionStrong" tone="muted">
              Rest between sets
            </Txt>
            <Segmented value={restSec} onChange={setRestSec} options={REST_OPTIONS} />
          </View>
        </View>

        <Sheet visible={picker} onClose={() => setPicker(false)} title="Add exercise">
          <ExerciseList
            compact
            onPick={(name) => {
              addExercise(name);
              setPicker(false);
            }}
          />
        </Sheet>

        <Sheet
          visible={confirm === "finish"}
          onClose={() => setConfirm(null)}
          title={liveSets ? "Finish workout?" : "No sets done yet"}
          footer={
            liveSets ? (
              <Button
                label="Save workout"
                full
                size="lg"
                onPress={() => {
                  setConfirm(null);
                  setRestEndsAt(null);
                  setSaved(finishWorkout());
                }}
              />
            ) : (
              <Button label="Keep training" full size="lg" onPress={() => setConfirm(null)} />
            )
          }
        >
          {liveSets ? (
            <View style={{ flexDirection: "row", gap: SPACE.xl, flexWrap: "wrap" }}>
              <Stat value={formatDuration(Math.round((now - active.startedAt) / 1000))} label="Time" />
              <Stat value={formatNumber(liveVolume)} unit="kg" label="Volume" color={DATA.training} />
              <Stat value={String(liveSets)} label="Sets done" />
            </View>
          ) : (
            <Txt tone="muted">Tick the circle next to each set you complete. Only ticked sets are saved.</Txt>
          )}
        </Sheet>

        <Sheet
          visible={confirm === "discard"}
          onClose={() => setConfirm(null)}
          title="Discard this workout?"
          footer={
            <Button
              label="Discard workout"
              destructive
              full
              size="lg"
              onPress={() => {
                setConfirm(null);
                setRestEndsAt(null);
                discardWorkout();
              }}
            />
          }
        >
          <Txt tone="muted">Nothing from this session will be saved. This can’t be undone.</Txt>
        </Sheet>
      </Screen>
    );
  }

  // ── Overview ───────────────────────────────
  const weekVolume = weekWorkouts.reduce((a, w) => a + w.volume, 0);
  const weekTime = weekWorkouts.reduce((a, w) => a + w.durationSec, 0);
  const volumeByDay = week.map((k) => ({
    key: k,
    label: shortDay(k),
    value: weekWorkouts.filter((w) => w.date === k).reduce((a, w) => a + w.volume, 0),
  }));

  return (
    <Screen title="Train" action={isWide ? <Button label="Start workout" icon="play" onPress={startWorkout} /> : undefined}>
      <View style={{ gap: SPACE.lg }}>
        {saved && (
          <Card tone="pearl">
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Ionicons name="checkmark-circle" size={28} color={c.success} />
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">Workout saved</Txt>
                <Txt variant="caption" tone="muted" num>
                  {formatNumber(saved.volume)} kg in {formatDuration(saved.durationSec)} across {saved.exercises.length}{" "}
                  {saved.exercises.length === 1 ? "exercise" : "exercises"}.
                </Txt>
              </View>
              <IconButton icon="close" label="Dismiss" size={32} onPress={() => setSaved(null)} />
            </View>
          </Card>
        )}

        {!isWide && <Button label="Start workout" icon="play" size="lg" full onPress={startWorkout} />}

        <Grid>
          <Cell>
            <Card>
              <SectionTitle title="Last 7 days" />
              <View style={{ flexDirection: "row", gap: SPACE.xl, flexWrap: "wrap", marginBottom: SPACE.lg }}>
                <Stat value={String(weekWorkouts.length)} label="Workouts" />
                <Stat value={formatNumber(weekVolume)} unit="kg" label="Volume" color={DATA.training} />
                <Stat value={formatDuration(weekTime)} label="Time" />
              </View>
              <BarChart data={volumeByDay} color={DATA.training} format={(v) => `${formatNumber(v)} kg`} height={120} />
            </Card>
          </Cell>
          <Cell>
            <Card>
              <SectionTitle title="History" detail={workouts.length ? `${workouts.length} workouts logged` : undefined} />
              {history.length === 0 ? (
                <EmptyState icon="time-outline" title="No workouts yet" body="Start a workout, tick off your sets, and it shows up here." />
              ) : (
                <View>
                  {history.map((w, i) => (
                    <View key={w.id} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }}>
                      <HistoryItem w={w} />
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </Cell>
        </Grid>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  exHead: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: SPACE.sm },
  setHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6, marginBottom: 4 },
  setRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 5, paddingHorizontal: 6, borderRadius: RADIUS.md },
  colSet: { width: 32 },
  colNum: { flex: 1 },
  colDone: { width: 32 },
  numCell: { borderWidth: 1, borderRadius: RADIUS.sm, paddingVertical: 8, paddingHorizontal: 10, textAlign: "center", minHeight: 40, ...font(600) },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  histRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, minHeight: 56 },
  histDetail: { paddingBottom: 12, gap: 6 },
});
