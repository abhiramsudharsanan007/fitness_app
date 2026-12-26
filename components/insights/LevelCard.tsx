// The consistency level (lib/levels.ts): a ring with the level, its name and
// what's left to the next one.
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useShallow } from "zustand/react/shallow";

import { Card, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber } from "@/lib/date";
import { levelFor, pointsByDay, totalPoints } from "@/lib/levels";
import { useStore } from "@/lib/store";

const SIZE = 64;
const STROKE = 6;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

export function useLevel() {
  const logs = useStore(useShallow((s) => ({ meals: s.meals, days: s.days, workouts: s.workouts })));
  return useMemo(() => levelFor(totalPoints(pointsByDay(logs))), [logs]);
}

export function LevelRow() {
  const { c } = useTheme();
  const l = useLevel();
  return (
    <View style={styles.row} accessible accessibilityLabel={`Level ${l.level}, ${l.name}. ${l.toNext} points to level ${l.level + 1}`}>
      <View style={styles.ring}>
        <Svg width={SIZE} height={SIZE} style={styles.arc}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.track} strokeWidth={STROKE} fill="none" />
          {l.progress > 0.01 && <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.primary} strokeWidth={STROKE} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - l.progress)} />}
        </Svg>
        <Txt variant="metricSm" num>{l.level}</Txt>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="tagline">{l.name}</Txt>
        <Txt variant="caption" tone="muted" num>{formatNumber(l.toNext)} points to level {l.level + 1}</Txt>
      </View>
    </View>
  );
}

export function LevelCard() {
  return (
    <Card style={{ gap: SPACE.sm }}>
      <LevelRow />
      <Txt variant="footnote" tone="muted">Points come from logging, moving and sleeping 7 hours or more. Eating less never earns any.</Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: SPACE.md },
  ring: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  arc: { position: "absolute", transform: [{ rotate: "-90deg" }] },
});
