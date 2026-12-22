// The one big number on Today: calories left, with the macros under it.
// Opens Eat.
import { router } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Meter, Row, TapCard, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useTween } from "@/hooks/use-tween";
import { formatNumber, todayKey } from "@/lib/date";
import { dayTotals, useStore } from "@/lib/store";

const SIZE = 92;
const STROKE = 9;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

export function CaloriesHero() {
  const { c } = useTheme();
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const today = todayKey();
  const t = useMemo(() => dayTotals(meals.filter((m) => m.date === today)), [meals, today]);
  const left = Math.round(targets.kcal - t.kcal);
  const shown = useTween(Math.abs(left));
  const arc = useTween(targets.kcal > 0 ? Math.min(1, t.kcal / targets.kcal) : 0, 450);
  const macros = [
    { label: "Protein", value: t.protein, goal: targets.protein, color: DATA.protein },
    { label: "Carbs", value: t.carbs, goal: targets.carbs, color: DATA.carbs },
    { label: "Fat", value: t.fat, goal: targets.fat, color: DATA.fat },
  ];
  const word = left >= 0 ? "left" : "over";

  return (
    <TapCard label={`${formatNumber(Math.abs(left))} calories ${word} today, ${formatNumber(t.kcal)} of ${formatNumber(targets.kcal)} eaten. Open Eat`} onPress={() => router.navigate("/food")} style={styles.card}>
      <Row justify="space-between" gap={SPACE.md}>
        <View style={{ flexShrink: 1 }}>
          <Txt variant="hero" num>
            {formatNumber(shown)}
          </Txt>
          <Txt variant="bodyStrong">Calories {word}</Txt>
          <Txt variant="caption" tone="muted" num>
            {formatNumber(t.kcal)} of {formatNumber(targets.kcal)} eaten
          </Txt>
        </View>
        <View style={styles.ring} aria-hidden>
          <Svg width={SIZE} height={SIZE} style={styles.arc}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.track} strokeWidth={STROKE} fill="none" />
            {arc > 0.005 && <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={DATA.calories} strokeWidth={STROKE} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - arc)} />}
          </Svg>
          <Ionicons name="flame" size={26} color={DATA.calories} />
        </View>
      </Row>
      <View style={styles.macros}>
        {macros.map((m) => (
          <View key={m.label} style={{ flex: 1, gap: 5 }}>
            <Txt variant="footnote" tone="muted">
              {m.label}
            </Txt>
            <Txt variant="captionStrong" num>
              {formatNumber(m.value)}
              <Txt variant="footnote" tone="muted" num>
                {" "}
                / {formatNumber(m.goal)} g
              </Txt>
            </Txt>
            <Meter value={m.value} max={m.goal} color={m.color} height={5} label={`${m.label}: ${formatNumber(m.value)} of ${formatNumber(m.goal)} grams`} />
          </View>
        ))}
      </View>
    </TapCard>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.xl, padding: 20, gap: SPACE.md },
  ring: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  arc: { position: "absolute", transform: [{ rotate: "-90deg" }] },
  macros: { flexDirection: "row", gap: SPACE.md },
});
