// Award medals: earned ones in colour, the rest grey with a progress ring.
import { Ionicons } from "@/components/ui/Icon";
import { ComponentProps, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Button, Card, SectionTitle, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Award, computeAwards } from "@/lib/awards";
import { useStore } from "@/lib/store";

const SIZE = 64;
const STROKE = 4;

function Medal({ a, width }: { a: Award; width: number }) {
  const { c } = useTheme();
  const earned = a.progress >= 1;
  const r = (SIZE - STROKE) / 2;
  const len = 2 * Math.PI * r;
  return (
    <View
      style={[styles.medal, { width }]}
      accessible
      accessibilityLabel={`${a.title}. ${a.how}. ${earned ? "Earned" : a.status}`}
    >
      <View style={{ width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" }}>
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={earned ? a.color : c.track} strokeWidth={STROKE} fill={earned ? `${a.color}26` : "none"} />
          {!earned && a.progress > 0 && (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={r}
              stroke={a.color}
              strokeOpacity={0.7}
              strokeWidth={STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${len * a.progress} ${len}`}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          )}
        </Svg>
        <Ionicons name={a.icon as ComponentProps<typeof Ionicons>["name"]} size={26} color={earned ? a.color : c.inkSubtle} />
      </View>
      <Txt variant="captionStrong" center numberOfLines={1}>
        {a.title}
      </Txt>
      <Txt variant="footnote" tone="muted" center numberOfLines={2}>
        {earned ? a.how : a.status}
      </Txt>
    </View>
  );
}

export function Awards() {
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const targets = useStore((s) => s.targets);
  const profile = useStore((s) => s.profile);
  const [all, setAll] = useState(false);
  const [w, setW] = useState(0);

  const awards = useMemo(
    () => computeAwards({ meals, days, workouts, weights, targets, profile }),
    [meals, days, workouts, weights, targets, profile],
  );
  const earned = awards.filter((a) => a.progress >= 1);
  // Earned first, then the closest ones to earning.
  const ordered = [...earned, ...awards.filter((a) => a.progress < 1).sort((a, b) => b.progress - a.progress)];
  // Fit whole rows: as many ~130 px columns as the card allows, at least 2.
  const GAP = SPACE.md;
  const cols = Math.max(2, Math.floor((w + GAP) / (130 + GAP)));
  const itemW = w ? Math.floor((w - GAP * (cols - 1)) / cols) : 130;
  const first = cols >= 6 ? cols : cols * 2;
  const shown = all ? ordered : ordered.slice(0, first);

  return (
    <Card>
      <SectionTitle title="Awards" detail={`${earned.length} of ${awards.length} earned`} />
      <View style={styles.grid} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && shown.map((a) => <Medal key={a.id} a={a} width={itemW} />)}
      </View>
      {awards.length > first && <Button label={all ? "Show fewer" : `Show all ${awards.length}`} variant="plain" style={styles.more} onPress={() => setAll(!all)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.md, rowGap: SPACE.lg },
  medal: { alignItems: "center", gap: 6 },
  more: { alignSelf: "center", marginTop: SPACE.md },
});
