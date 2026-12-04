// Concentric goal rings: Exercise (outer), Move, Fuel (inner).
// Each ring fills clockwise from 12 o'clock; past 100% it keeps going for a second lap.
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { Txt } from "@/components/ui";
import { useDrawIn } from "@/hooks/use-draw-in";
import { useFirstShow, useTween } from "@/hooks/use-tween";
import { Ring } from "@/lib/analytics";
import { formatNumber } from "@/lib/date";

export function Rings({ rings, size = 160, label, animate }: { rings: Ring[]; size?: number; label?: string; /** Draw the arcs in from zero the first time they show in a session. */ animate?: boolean }) {
  const first = useFirstShow("rings");
  const drawn = useDrawIn(1100, 150);
  const k = animate && first ? drawn : 1;
  const stroke = Math.max(4, Math.round(size * 0.115));
  const gap = Math.max(1.5, size * 0.018);
  const mid = size / 2;
  const summary = rings.map((r) => `${r.label} ${Math.round(r.progress * 100)}%`).join(", ");

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label ? `${label}: ${summary}` : summary}
      // Rotate so arcs start at 12 o'clock (SVG circles start at 3 o'clock).
      style={{ width: size, height: size, transform: [{ rotate: "-90deg" }] }}
    >
      <Svg width={size} height={size}>
        {rings.map((r, i) => {
          const radius = mid - stroke / 2 - i * (stroke + gap);
          if (radius <= stroke / 2) return null;
          return <Arc key={r.key} mid={mid} radius={radius} stroke={stroke} color={r.color} progress={Math.max(0, r.progress) * k} />;
        })}
      </Svg>
    </View>
  );
}

/** One ring. When its value changes (you logged something) it glides to the new length. */
function Arc({ mid, radius, stroke, color, progress }: { mid: number; radius: number; stroke: number; color: string; progress: number }) {
  const p = useTween(progress, 450);
  const circ = 2 * Math.PI * radius;
  const first = Math.min(1, p);
  const lap = p > 1 ? Math.min(1, p - 1) : 0;
  const arc = (frac: number) => ({
    strokeDasharray: `${circ} ${circ}`,
    strokeDashoffset: circ * (1 - frac),
  });
  return (
    <G>
      <Circle cx={mid} cy={mid} r={radius} stroke={color} strokeOpacity={0.22} strokeWidth={stroke} fill="none" />
      {first > 0.001 && <Circle cx={mid} cy={mid} r={radius} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" {...arc(first)} />}
      {lap > 0.001 && (
        // Second lap drawn slightly darker so the overlap reads as "more than 100%".
        <Circle cx={mid} cy={mid} r={radius} stroke="#000" strokeOpacity={0.18} strokeWidth={stroke} fill="none" strokeLinecap="round" {...arc(lap)} />
      )}
    </G>
  );
}

/** Ring legend: colour, label, value / goal and percentage. */
export function RingLegend({ rings, onTile, columns }: { rings: Ring[]; onTile?: boolean; columns?: boolean }) {
  if (columns) {
    // Narrow screens: three side-by-side columns under the rings.
    return (
      <View style={{ flexDirection: "row", gap: 12 }}>
        {rings.map((r) => (
          <View key={r.key} style={{ flex: 1, gap: 2 }}>
            <View style={[styles.bar, { backgroundColor: r.color }]} />
            <Txt variant="captionStrong" tone={onTile ? "onTileMuted" : "muted"}>
              {r.label}
            </Txt>
            <Txt variant="bodyStrong" tone={onTile ? "onTile" : "ink"} num>
              {formatNumber(r.value)}
            </Txt>
            <Txt variant="footnote" tone={onTile ? "onTileMuted" : "muted"} num>
              of {formatNumber(r.goal)} {r.unit === "g protein" ? "g" : r.unit}
            </Txt>
            <Txt variant="captionStrong" color={r.color} num>
              {Math.round(r.progress * 100)}%
            </Txt>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: 14 }}>
      {rings.map((r) => (
        <View key={r.key} style={styles.row}>
          <View style={[styles.swatch, { backgroundColor: r.color }]} />
          <View style={{ flex: 1 }}>
            <Txt variant="captionStrong" tone={onTile ? "onTileMuted" : "muted"}>
              {r.label}
            </Txt>
            <Txt variant="tagline" tone={onTile ? "onTile" : "ink"} num>
              {formatNumber(r.value)}
              <Txt variant="caption" tone={onTile ? "onTileMuted" : "muted"} num>
                {" "}
                / {formatNumber(r.goal)} {r.unit}
              </Txt>
            </Txt>
          </View>
          <Txt variant="captionStrong" color={r.color} num>
            {Math.round(r.progress * 100)}%
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  swatch: { width: 4, alignSelf: "stretch", borderRadius: 2 },
  bar: { height: 4, width: 24, borderRadius: 2, marginBottom: 6 },
});
