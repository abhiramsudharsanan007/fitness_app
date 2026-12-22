// Data display: meters, bar chart, line chart, stat blocks.
import { useMemo, useState } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, relativeDay } from "@/lib/date";
import { useDrawIn } from "@/hooks/use-draw-in";
import { Txt } from "./Text";

/** Capsule progress meter. Over-target shows as a full bar. */
export function Meter({
  value,
  max,
  color,
  height = 10,
  onTile,
  label,
}: {
  value: number;
  max: number;
  color: string;
  height?: number;
  onTile?: boolean;
  /** What it measures, for screen readers; defaults to "value of max". */
  label?: string;
}) {
  const { c } = useTheme();
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? `${Math.round(value)} of ${Math.round(max)}`}
      accessibilityValue={{ min: 0, max: Math.round(max), now: Math.round(value) }}
      style={{ height, borderRadius: RADIUS.pill, backgroundColor: onTile ? c.trackOnTile : c.track, overflow: "hidden" }}
    >
      <View
        style={{
          width: `${pct * 100}%`,
          minWidth: value > 0 ? height : 0,
          height: "100%",
          borderRadius: RADIUS.pill,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/** A labelled number: value + unit with a caption underneath. */
export function Stat({
  value,
  unit,
  label,
  color,
  size = "metric",
  onTile,
}: {
  value: string;
  unit?: string;
  label: string;
  color?: string;
  size?: "hero" | "metric" | "metricSm";
  onTile?: boolean;
}) {
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
        <Txt variant={size} num tone={onTile ? "onTile" : "ink"}>
          {value}
        </Txt>
        {unit ? (
          <Txt variant={size === "hero" ? "lead" : "caption"} tone={onTile ? "onTileMuted" : "muted"}>
            {unit}
          </Txt>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
        {color ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} /> : null}
        <Txt variant="caption" tone={onTile ? "onTileMuted" : "muted"}>
          {label}
        </Txt>
      </View>
    </View>
  );
}

/** Vertical bars with day labels; highlights today, the last bar unless `current` says otherwise. */
export function BarChart({
  data,
  color,
  goal,
  height = 140,
  format = (v: number) => formatNumber(v),
  latestLabel = "Today",
  current,
}: {
  data: { label: string; value: number; key: string }[];
  color: string;
  goal?: number;
  height?: number;
  format?: (v: number) => string;
  /** Caption for the newest bar when nothing is hovered. */
  latestLabel?: string;
  /** Key of the bar to highlight when it isn't the last one. */
  current?: string;
}) {
  const { c } = useTheme();
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value), 1);
  const goalTop = goal ? height - (goal / max) * height : null;
  const [selected, setSelected] = useState<number | null>(null);
  const shown = selected ?? (data.some((d) => d.key === current) ? data.findIndex((d) => d.key === current) : data.length - 1);
  // Dense charts (a month of days) get thinner gaps and fewer labels.
  const gap = data.length > 14 ? 3 : 8;
  const barW = data.length > 14 ? 6 : 10;
  const grow = useDrawIn(700, 100);
  const labelEvery = data.length > 14 ? Math.ceil(data.length / 7) : data.length > 8 ? 2 : 1;
  return (
    <View>
      <Txt variant="caption" tone="muted" num style={{ marginBottom: 8 }}>
        {selected === null ? latestLabel : relativeDay(data[shown]?.key ?? "")}: {format(data[shown]?.value ?? 0)}
      </Txt>
      <View style={{ height, flexDirection: "row", alignItems: "flex-end", gap }}>
        {goalTop !== null && (
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: 0, right: 0, top: goalTop, borderTopWidth: 1, borderStyle: "dashed", borderColor: c.inkSubtle, opacity: 0.6 }}
          />
        )}
        {data.map((d, i) => (
          <View
            key={d.key}
            style={{ flex: 1, height: "100%", justifyContent: "flex-end", alignItems: "center" }}
            onTouchStart={() => setSelected(i)}
            // @ts-expect-error web-only hover handlers
            onMouseEnter={() => setSelected(i)}
            onMouseLeave={() => setSelected(null)}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${d.label}: ${format(d.value)}`}
          >
            {/* Rounded pill bars that grow in; the selected day is full strength. */}
            <View
              style={{
                width: "100%",
                maxWidth: data.length > 14 ? 14 : 30,
                height: d.value > 0 ? Math.max(barW, (d.value / max) * height * grow) : barW,
                borderRadius: RADIUS.pill,
                backgroundColor: d.value > 0 ? color : c.track,
                opacity: i === shown || d.value === 0 ? 1 : 0.8,
              }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap, marginTop: 8 }}>
        {data.map((d, i) => (
          // A label may be wider than its bar (a month of days): it overflows its
          // slot, centred under the bar, instead of being cut to "…" as Android does.
          <View key={d.key} style={{ flex: 1, alignItems: "center", overflow: "visible" }}>
            {(data.length - 1 - i) % labelEvery === 0 ? (
              <Txt variant="footnote" tone={i === shown ? "ink" : "subtle"} center maxFontSizeMultiplier={1.3} style={{ width: 48 }}>
                {d.label}
              </Txt>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** One bar split into proportional segments (e.g. calories from protein, carbs, fat). */
export function SplitBar({
  parts,
  height = 12,
  onTile,
}: {
  parts: { key: string; value: number; color: string }[];
  height?: number;
  onTile?: boolean;
}) {
  const { c } = useTheme();
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={total > 0 ? parts.filter((p) => p.value > 0).map((p) => `${p.key} ${Math.round((p.value / total) * 100)}%`).join(", ") : "Nothing yet"}
      style={{ height, flexDirection: "row", gap: total > 0 ? 2 : 0, borderRadius: RADIUS.pill, overflow: "hidden", backgroundColor: onTile ? c.trackOnTile : c.track }}
    >
      {total > 0 &&
        parts.filter((p) => p.value > 0).map((p) => <View key={p.key} style={{ flex: p.value / total, backgroundColor: p.color }} />)}
    </View>
  );
}

/** Small "+12% vs previous" line. Direction only; whether up is good depends on the goal. */
export function Delta({ value, suffix = "vs previous period" }: { value: number | null; suffix?: string }) {
  if (value === null || !Number.isFinite(value)) {
    return (
      <Txt variant="footnote" tone="subtle">
        No earlier data to compare
      </Txt>
    );
  }
  const pct = Math.round(value * 100);
  const arrow = pct > 0 ? "↑" : pct < 0 ? "↓" : "→";
  return (
    <Txt variant="footnote" tone="muted" num>
      {arrow} {Math.abs(pct)}% {suffix}
    </Txt>
  );
}

/** Smooth line for trends (weight). */
export function LineChart({
  points,
  color,
  height = 160,
  goal,
}: {
  points: number[];
  color: string;
  height?: number;
  goal?: number;
}) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const geo = useMemo(() => {
    if (width === 0 || points.length === 0) return null;
    const vals = goal ? [...points, goal] : points;
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (hi - lo < 2) {
      lo -= 1;
      hi += 1;
    }
    const pad = 8;
    const x = (i: number) => (points.length === 1 ? width / 2 : pad + (i / (points.length - 1)) * (width - pad * 2));
    const y = (v: number) => pad + (1 - (v - lo) / (hi - lo)) * (height - pad * 2);
    const pts = points.map((v, i) => [x(i), y(v)] as const);
    // Catmull-Rom → cubic Bézier for a gentle curve.
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] ?? p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
    }
    const area = `${d} L ${pts[pts.length - 1][0]} ${height} L ${pts[0][0]} ${height} Z`;
    return { d, area, last: pts[pts.length - 1], goalY: goal ? y(goal) : null };
  }, [width, points, height, goal]);

  return (
    <View style={{ height }} onLayout={onLayout}>
      {geo && (
        <Svg width={width} height={height}>
          {geo.goalY !== null && (
            <Line x1={0} x2={width} y1={geo.goalY} y2={geo.goalY} stroke={c.inkSubtle} strokeDasharray="4 4" strokeWidth={1} />
          )}
          {points.length > 1 && <Path d={geo.area} fill={color} fillOpacity={0.1} />}
          {points.length > 1 && <Path d={geo.d} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" />}
          <Circle cx={geo.last[0]} cy={geo.last[1]} r={5} fill={color} stroke={c.surface} strokeWidth={2} />
        </Svg>
      )}
    </View>
  );
}

/** Horizontal scale with a marker (e.g. BMI). */
export function ScaleBar({
  value,
  min,
  max,
  bands,
}: {
  value: number;
  min: number;
  max: number;
  bands: { upTo: number; color: string; label: string }[];
}) {
  const { c } = useTheme();
  const pos = Math.min(1, Math.max(0, (value - min) / (max - min)));
  let start = min;
  return (
    <View>
      <View style={styles.scaleWrap}>
        <View style={styles.scale}>
          {bands.map((b) => {
            const w = (Math.min(b.upTo, max) - start) / (max - min);
            start = Math.min(b.upTo, max);
            return <View key={b.label} style={{ flex: w, backgroundColor: b.color, height: "100%" }} />;
          })}
        </View>
        <View style={[styles.marker, { left: `${pos * 100}%`, borderColor: c.surface, backgroundColor: c.ink }]} />
      </View>
      <View style={{ flexDirection: "row", marginTop: 8 }}>
        {bands.map((b, i) => (
          <Txt key={b.label} variant="footnote" tone="subtle" style={{ flex: 1, textAlign: i === 0 ? "left" : i === bands.length - 1 ? "right" : "center" }}>
            {b.label}
          </Txt>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scaleWrap: { height: 18, justifyContent: "center" },
  scale: { height: 8, borderRadius: RADIUS.pill, flexDirection: "row", overflow: "hidden" },
  marker: { position: "absolute", top: 0, width: 18, height: 18, borderRadius: 9, borderWidth: 3, marginLeft: -9 },
});
