// Ring history: rings per day for a week, a calendar for a month, and a heat
// grid for three months.
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Rings } from "@/components/health/Rings";
import { Card, Row, SectionTitle, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { dayRings, ringsClosed } from "@/lib/analytics";
import { fromKey, shortDay } from "@/lib/date";
import type { Trends } from "./useTrends";

function History({ t }: { t: Trends }) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const { keys, logs } = t;
  const days = useMemo(() => keys.map((k) => ({ key: k, rings: dayRings(k, logs) })), [keys, logs]);

  if (keys.length <= 7) {
    return (
      <Row gap={4}>
        {days.map((d) => (
          <View key={d.key} style={{ alignItems: "center", gap: 6, flex: 1 }}>
            <Rings rings={d.rings} size={isWide ? 64 : 38} label={d.key} />
            <Txt variant="footnote" tone="subtle">
              {shortDay(d.key)}
            </Txt>
          </View>
        ))}
      </Row>
    );
  }

  if (keys.length <= 31) {
    // Columns are weekdays; the first row is padded to the right weekday.
    const lead = (fromKey(keys[0]).getDay() + 6) % 7; // Monday = 0
    const cells: ((typeof days)[number] | null)[] = [...Array(lead).fill(null), ...days];
    return (
      <View style={{ gap: 6 }}>
        <Row gap={0}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <Txt key={i} variant="footnote" tone="subtle" center style={{ flex: 1 }}>
              {d}
            </Txt>
          ))}
        </Row>
        <View style={styles.calGrid}>
          {cells.map((d, i) => (
            <View key={d?.key ?? `pad-${i}`} style={styles.calCell}>
              {d && <Rings rings={d.rings} size={isWide ? 40 : 30} label={d.key} />}
            </View>
          ))}
        </View>
      </View>
    );
  }

  // One square per day, darker for more rings closed.
  const shades = [c.track, `${DATA.steps}55`, `${DATA.steps}99`, DATA.steps];
  return (
    <View style={{ gap: SPACE.sm }}>
      <View style={styles.heat}>
        {days.map((d) => (
          <View
            key={d.key}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${d.key}: ${ringsClosed(d.rings)} rings closed`}
            style={[styles.heatCell, { backgroundColor: shades[ringsClosed(d.rings)] }]}
          />
        ))}
      </View>
      <Row gap={6}>
        <Txt variant="footnote" tone="subtle">
          Rings closed:
        </Txt>
        {shades.map((s, i) => (
          <Row key={i} gap={4}>
            <View style={[styles.heatCell, { backgroundColor: s }]} />
            <Txt variant="footnote" tone="subtle">
              {i}
            </Txt>
          </Row>
        ))}
      </Row>
    </View>
  );
}

export function RingHistory({ t }: { t: Trends }) {
  return (
    <Card>
      <SectionTitle title="Rings" detail={`Exercise, Move and Fuel. All three closed on ${t.now.perfectDays} of ${t.range} days.`} />
      <History t={t} />
    </Card>
  );
}

const styles = StyleSheet.create({
  calGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  calCell: { width: `${100 / 7}%`, alignItems: "center" },
  heat: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  heatCell: { width: 14, height: 14, borderRadius: 3 },
});
