// Cycle tracking (Progress → Health, and a Today tile once used). Tap days on
// the five-week calendar to mark a period; predictions come from lib/cycle.ts
// and are labelled as estimates.
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Card, Segmented, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { cycleInfo } from "@/lib/cycle";
import { addDays, dateKey, fromKey, relativeDay, todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";
import { Head } from "./Cards";

export const CYCLE = "#e58fb8";
const FERTILE = "#7ea4f7";
const PHASE = {
  period: "Period",
  follicular: "Follicular phase",
  fertile: "Fertile window (estimate)",
  luteal: "Luteal phase",
} as const;
const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

export function CycleCard({ compact }: { compact?: boolean }) {
  const { c } = useTheme();
  const today = todayKey();
  const days = useStore((s) => s.days);
  const updateDay = useStore((s) => s.updateDay);
  const info = useMemo(() => cycleInfo(days, today), [days, today]);

  // Four weeks back and one ahead, starting on a Monday.
  const grid = useMemo(() => {
    const t = fromKey(today);
    const monday = addDays(t, -((t.getDay() + 6) % 7) - 28);
    return Array.from({ length: 35 }, (_, i) => dateKey(addDays(monday, i)));
  }, [today]);
  const predicted = new Set<string>();
  if (info.nextStart) for (let i = 0; i < info.periodLength; i++) predicted.add(dateKey(addDays(fromKey(info.nextStart), i)));
  const fertile = (k: string) => !!info.fertile && k >= info.fertile.from && k <= info.fertile.to;
  const flow = days[today]?.period;

  const toggle = (k: string) => updateDay(k, { period: days[k]?.period ? undefined : 2 });

  const sub =
    info.day === null
      ? "Tap the days of your last period. Predictions get better with each cycle."
      : info.daysToNext !== null && info.daysToNext < 0
        ? `Day ${info.day}. Your period is ${-info.daysToNext} ${info.daysToNext === -1 ? "day" : "days"} later than expected.`
        : `Day ${info.day} · ${PHASE[info.phase!]}`;

  return (
    <Card style={{ flexGrow: 1 }}>
      <Head icon="flower" color={CYCLE} title="Cycle" sub={sub} />
      {info.nextStart && info.daysToNext !== null && info.daysToNext >= 0 && (
        <View style={[styles.next, { backgroundColor: c.raised }]}>
          <View style={{ flex: 1 }}>
            <Txt variant="footnote" tone="muted">
              Next period
            </Txt>
            <Txt variant="bodyStrong">{info.daysToNext === 0 ? "Expected today" : `In ${info.daysToNext} ${info.daysToNext === 1 ? "day" : "days"}, ${relativeDay(info.nextStart)}`}</Txt>
          </View>
          {!compact && info.fertile && (
            <View style={{ flex: 1 }}>
              <Txt variant="footnote" tone="muted">
                Fertile window
              </Txt>
              <Txt variant="bodyStrong">
                {relativeDay(info.fertile.from)} – {relativeDay(info.fertile.to)}
              </Txt>
            </View>
          )}
        </View>
      )}

      {!compact && (
        <View style={{ gap: 4, marginTop: SPACE.md }} accessibilityLabel="Period calendar, last four weeks and the next">
          <View style={styles.week}>
            {LETTERS.map((l, i) => (
              <Txt key={i} variant="footnote" tone="subtle" style={styles.letter}>
                {l}
              </Txt>
            ))}
          </View>
          {[0, 1, 2, 3, 4].map((w) => (
            <View key={w} style={styles.week}>
              {grid.slice(w * 7, w * 7 + 7).map((k) => {
                const on = !!days[k]?.period;
                const future = k > today;
                const pred = !on && predicted.has(k);
                const fert = !on && !pred && fertile(k);
                return (
                  <Pressable
                    key={k}
                    disabled={future}
                    onPress={() => toggle(k)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on, disabled: future }} aria-checked={on}
                    accessibilityLabel={`${relativeDay(k)}${on ? ", period" : pred ? ", period expected" : fert ? ", fertile window" : ""}`}
                    style={({ pressed }) => [styles.cell, pressed && { transform: [{ scale: 0.9 }] }]}
                  >
                    <View
                      style={[
                        styles.day,
                        on && { backgroundColor: CYCLE },
                        pred && { borderWidth: 1.5, borderStyle: "dashed", borderColor: CYCLE },
                        fert && { backgroundColor: `${FERTILE}2a` },
                        k === today && !on && { borderWidth: 1.5, borderColor: c.ink },
                      ]}
                    >
                      <Txt variant="footnote" num color={on ? "#ffffff" : undefined} tone={on ? undefined : future ? "subtle" : "ink"}>
                        {fromKey(k).getDate()}
                      </Txt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={styles.legend}>
            <Legend color={CYCLE} label="Period" />
            <Legend color={CYCLE} label="Expected" dashed />
            <Legend color={`${FERTILE}55`} label="Fertile (estimate)" />
          </View>
        </View>
      )}

      {flow !== undefined && (
        <View style={{ gap: 6, marginTop: SPACE.md }}>
          <Txt variant="captionStrong" tone="muted">
            Flow today
          </Txt>
          <Segmented
            value={flow}
            onChange={(v) => updateDay(today, { period: v })}
            options={[
              { value: 1, label: "Light" },
              { value: 2, label: "Medium" },
              { value: 3, label: "Heavy" },
            ]}
          />
        </View>
      )}

      {!compact && (
        <Txt variant="footnote" tone="subtle" style={{ marginTop: SPACE.md }}>
          {info.cyclesLogged
            ? `Average cycle ${info.cycleLength} days, period ${info.periodLength} days, from ${info.cyclesLogged} ${info.cyclesLogged === 1 ? "cycle" : "cycles"}. `
            : "Until two periods are logged, a 28-day cycle is assumed. "}
          Estimates only; not for contraception.
        </Txt>
      )}
    </Card>
  );
}

function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={[styles.swatch, dashed ? { borderWidth: 1.5, borderStyle: "dashed", borderColor: color } : { backgroundColor: color }]} />
      <Txt variant="footnote" tone="muted">
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  next: { flexDirection: "row", gap: SPACE.md, borderRadius: RADIUS.md, padding: 12 },
  week: { flexDirection: "row", gap: 4 },
  letter: { flex: 1, textAlign: "center" },
  cell: { flex: 1, alignItems: "center", paddingVertical: 2 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.md, marginTop: 6 },
  swatch: { width: 12, height: 12, borderRadius: 6 },
});
