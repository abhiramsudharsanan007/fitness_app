// The daily check-in: last night's sleep, how you feel, this morning's weight
// and a water top-up, in one sheet instead of four. It asks only for what
// isn't logged yet today, so a second check-in is shorter than the first.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { MOODS } from "@/components/today/MoodTile";
import { Button, Field, Sheet, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { hoursBetween, parseTime, todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";
import { useWeightUnit, weightRange } from "@/lib/units";

const WATER = [250, 500];
const LEVELS = [1, 2, 3, 4, 5];
const SORE = ["None", "A bit", "Some", "Sore", "Very"];
const STRESS = ["Calm", "Low", "Some", "High", "Very"];

/** One row of 1-5 chips; tapping the chosen one again clears it. */
function Scale({ label, words, value, onChange }: { label: string; words: string[]; value?: number; onChange: (v?: number) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="captionStrong" tone="muted">
        {label}
      </Txt>
      <View style={styles.faces} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {LEVELS.map((n) => {
          const on = value === n;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(on ? undefined : n)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }} aria-checked={on}
              accessibilityLabel={`${label}: ${words[n - 1]}`}
              style={[styles.level, { backgroundColor: on ? `${c.primaryFocus}26` : c.raised, borderColor: on ? c.primaryFocus : "transparent" }]}
            >
              <Txt variant="footnote" tone={on ? "primary" : "muted"} numberOfLines={1}>
                {words[n - 1]}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A small minus / count / plus counter. */
function Counter({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.counter, { backgroundColor: c.raised }]}>
      <Txt variant="caption" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Button label="–" variant="plain" size="sm" onPress={() => onChange(Math.max(0, value - 1))} disabled={!value} accessibilityLabel={`Fewer ${label.toLowerCase()}`} />
      <Txt variant="bodyStrong" num style={{ minWidth: 18, textAlign: "center" }}>
        {value}
      </Txt>
      <Button label="+" variant="plain" size="sm" onPress={() => onChange(Math.min(max, value + 1))} accessibilityLabel={`More ${label.toLowerCase()}`} />
    </View>
  );
}

export function CheckIn({ visible, onClose, readinessOnly = false }: { visible: boolean; onClose: () => void; readinessOnly?: boolean }) {
  const { c } = useTheme();
  const today = todayKey();
  const day = useStore((s) => s.days[today]);
  const weighed = useStore((s) => s.weights.some((w) => w.date === today));
  const updateDay = useStore((s) => s.updateDay);
  const logWeight = useStore((s) => s.logWeight);
  const addWater = useStore((s) => s.addWater);
  const w = useWeightUnit();

  // What to ask, fixed when the sheet opens so parts don't vanish while typing.
  const [ask, setAsk] = useState({ sleep: false, mood: false, weight: false, body: false, habits: false });
  const [hours, setHours] = useState("");
  const [bed, setBed] = useState("");
  const [wake, setWake] = useState("");
  const [mood, setMood] = useState<number | undefined>();
  const [kg, setKg] = useState("");
  const [water, setWater] = useState(0);
  const [soreness, setSoreness] = useState<number | undefined>();
  const [stress, setStress] = useState<number | undefined>();
  const [coffee, setCoffee] = useState(0);
  const [drinks, setDrinks] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setAsk({
      sleep: readinessOnly || day?.sleepHours === undefined,
      mood: readinessOnly || day?.mood === undefined,
      weight: !readinessOnly && !weighed,
      body: readinessOnly || (day?.soreness === undefined && day?.stress === undefined),
      habits: !readinessOnly && new Date().getHours() >= 17 && day?.caffeine === undefined && day?.alcohol === undefined,
    });
    setSoreness(readinessOnly ? day?.soreness : undefined);
    setStress(readinessOnly ? day?.stress : undefined);
    setCoffee(0);
    setDrinks(0);
    setNote(day?.note ?? "");
    setHours(readinessOnly && day?.sleepHours !== undefined ? String(day.sleepHours) : "");
    setBed("");
    setWake("");
    setMood(readinessOnly ? day?.mood : undefined);
    setKg("");
    setWater(0);
    setError("");
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, readinessOnly]);

  if (!visible) return null;

  const bedT = parseTime(bed);
  const wakeT = parseTime(wake);
  const fromTimes = bedT && wakeT ? hoursBetween(bedT, wakeT) : null;
  const hour = new Date().getHours();
  const morning = hour < 12;
  const title = readinessOnly ? "Readiness check-in" : morning ? "Morning check-in" : hour >= 17 ? "Evening check-in" : "Check-in";
  const nothingToAsk = !ask.sleep && !ask.mood && !ask.weight && !ask.body;

  const filled = !!(hours.trim() || fromTimes !== null || mood !== undefined || kg.trim() || water || soreness !== undefined || stress !== undefined || coffee || drinks || note.trim() !== (day?.note ?? ""));

  const save = () => {
    // Check everything first, so nothing is half saved.
    if ((bed && !bedT) || (wake && !wakeT)) return setError("Enter times like 23:15 or 06:45.");
    let sleep: number | undefined;
    if (fromTimes !== null) sleep = fromTimes || undefined;
    else if (hours.trim()) {
      const n = parseFloat(hours.replace(",", "."));
      if (!Number.isFinite(n) || n <= 0 || n > 24) return setError("Sleep should be between 0 and 24 hours.");
      sleep = Math.round(n * 4) / 4;
    }
    let weightKg: number | undefined;
    if (kg.trim()) {
      const n = parseFloat(kg.replace(",", "."));
      const r = weightRange(w.unit);
      if (!Number.isFinite(n) || n < r.min || n > r.max) return setError(`Weight should be between ${r.min} and ${r.max} ${w.unit}.`);
      weightKg = w.toKg(n);
    }

    const patch: { sleepHours?: number; bedTime?: string; wakeTime?: string; mood?: number; soreness?: number; stress?: number; caffeine?: number; alcohol?: number } = {};
    if (sleep !== undefined) {
      patch.sleepHours = sleep;
      if (fromTimes !== null) Object.assign(patch, { bedTime: bedT!, wakeTime: wakeT! });
      else if (readinessOnly && day?.sleepHours !== sleep) Object.assign(patch, { bedTime: undefined, wakeTime: undefined });
    }
    if (mood !== undefined) patch.mood = mood;
    if (readinessOnly || soreness !== undefined) patch.soreness = soreness;
    if (note.trim() !== (day?.note ?? "")) Object.assign(patch, { note: note.trim().slice(0, 500) || undefined });
    if (readinessOnly || stress !== undefined) patch.stress = stress;
    // Evening counters: saving says "I counted", so zero is a real answer.
    if (ask.habits && (coffee || drinks || filled)) Object.assign(patch, { caffeine: coffee, alcohol: drinks });
    if (Object.keys(patch).length) updateDay(today, patch);
    if (weightKg !== undefined) logWeight(weightKg, today);
    if (water) addWater(water);
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={title}
      footer={<Button label={readinessOnly || filled ? "Save check-in" : "Close"} onPress={readinessOnly || filled ? save : onClose} full size="lg" />}
    >
      <View style={{ gap: SPACE.lg }}>
        {nothingToAsk && (
          <Txt variant="caption" tone="muted">
            Sleep, mood, weight and how you feel are already logged for today. You can still add water below.
          </Txt>
        )}

        {ask.sleep && (
          <View style={{ gap: SPACE.sm }}>
            <Txt variant="bodyStrong">Last night’s sleep</Txt>
            <Field
              label="Hours slept"
              value={fromTimes !== null ? String(fromTimes) : hours}
              editable={fromTimes === null}
              onChangeText={(t) => (setHours(t), setError(""))}
              keyboardType="decimal-pad"
              placeholder="7.5"
              unit="hours"
            />
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field label="Went to bed" value={bed} onChangeText={(t) => (setBed(t), setError(""))} placeholder="23:15" keyboardType="numbers-and-punctuation" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Woke up" value={wake} onChangeText={(t) => (setWake(t), setError(""))} placeholder="06:45" keyboardType="numbers-and-punctuation" />
              </View>
            </View>
          </View>
        )}

        {ask.mood && (
          <View style={{ gap: SPACE.sm }}>
            <Txt variant="bodyStrong">{hour < 17 ? "How do you feel?" : "How was today?"}</Txt>
            <View style={styles.faces} accessibilityRole="radiogroup">
              {MOODS.map((m) => {
                const on = m.value === mood;
                return (
                  <Pressable
                    key={m.value}
                    onPress={() => setMood(m.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }} aria-checked={on}
                    accessibilityLabel={m.label}
                    style={({ pressed }) => [
                      styles.face,
                      { backgroundColor: on ? `${m.color}33` : c.raised, borderColor: on ? m.color : "transparent" },
                      pressed && { transform: [{ scale: 0.92 }] },
                    ]}
                  >
                    <Txt style={{ fontSize: 24, lineHeight: 30 }}>{m.face}</Txt>
                    <Txt variant="footnote" tone={on ? "ink" : "muted"}>
                      {m.label}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {ask.body && (
          <View style={{ gap: SPACE.sm }}>
            <Txt variant="bodyStrong">Body and mind</Txt>
            <Scale label="Muscle soreness" words={SORE} value={soreness} onChange={setSoreness} />
            <Scale label="Stress" words={STRESS} value={stress} onChange={setStress} />
          </View>
        )}

        {ask.habits && (
          <View style={{ gap: SPACE.sm }}>
            <Txt variant="bodyStrong">Today’s drinks</Txt>
            <Txt variant="caption" tone="muted">
              Counted over a few weeks, these show how they change your sleep.
            </Txt>
            <Counter label="Coffee or tea" value={coffee} onChange={setCoffee} max={15} />
            <Counter label="Alcoholic drinks" value={drinks} onChange={setDrinks} max={20} />
          </View>
        )}

        {ask.weight && (
          <Field
            label={morning ? "Weight this morning (optional)" : "Weight today (optional)"}
            value={kg}
            onChangeText={(t) => (setKg(t), setError(""))}
            keyboardType="decimal-pad"
            placeholder={w.unit === "lb" ? "160" : "72.4"}
            unit={w.unit}
          />
        )}

        {!readinessOnly && <View style={{ gap: SPACE.sm }}>
          <Txt variant="bodyStrong">Water</Txt>
          <Txt variant="caption" tone="muted">
            {((day?.waterMl ?? 0) / 1000).toFixed(1)} L so far today{water ? `, plus ${water} ml` : ""}.
          </Txt>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {WATER.map((ml) => (
              <Button key={ml} label={`+${ml} ml`} variant="secondary" size="sm" onPress={() => setWater((v) => Math.min(v + ml, 3000))} />
            ))}
            {water > 0 && <Button label="Reset" variant="plain" size="sm" onPress={() => setWater(0)} />}
          </View>
        </View>}

        {!readinessOnly && <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Headache, great run, late night…" multiline maxLength={500} />}

        {error ? (
          <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Txt>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  faces: { flexDirection: "row", gap: 6 },
  level: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1.5 },
  counter: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: RADIUS.md, paddingLeft: SPACE.md, paddingVertical: 2 },
  face: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1.5 },
});
