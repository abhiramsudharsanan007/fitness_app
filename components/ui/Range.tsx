// The Zenith landscape: days as mountains, as tall as what got done, under a
// sun that climbs with the current one. A finished day has a gold summit.
// Used for the week on Today, for setup's progress and behind sign-in.
import { ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { SUN } from "@/constants/theme";

export interface Peak {
  key: string;
  /** How much of the day got done, 0 to 1. */
  progress: number;
  /** Still to come: only a dotted outline. */
  future?: boolean;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const blend = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};
// Night, first light, morning, midday. The top stays deep enough for white text.
const SKIES = [
  ["#0d1f38", "#24456b"],
  ["#17345c", "#d98058"],
  ["#1a4a7c", "#ffc07a"],
  ["#17558f", "#8fd0f5"],
] as const;

export function skyAt(p: number): [string, string] {
  const at = Math.max(0, Math.min(1, p)) * (SKIES.length - 1);
  const i = Math.min(SKIES.length - 2, Math.floor(at));
  return [blend(SKIES[i][0], SKIES[i + 1][0], at - i), blend(SKIES[i][1], SKIES[i + 1][1], at - i)];
}

/** The ground's colour, so what's under the scene can join it. */
export const GROUND = "#0c1b2d";
// Below the words at the top of the scene, so none sits on a letter.
const STARS = [[0.06, 0.5], [0.17, 0.62], [0.31, 0.47], [0.44, 0.58], [0.56, 0.46], [0.67, 0.6], [0.79, 0.49], [0.9, 0.61], [0.97, 0.45]];

/** One mountain: a soft, round hill when little got done, a sharp peak when it all did. */
export function mountain(x: number, base: number, h: number, half: number, v: number, shadeLeft: boolean) {
  const r = half * (0.12 + 0.5 * (1 - v)); // how far from the middle the tip starts to round
  const top = base - h;
  const shoulder = top + (r * h) / half;
  const tip = (top + shoulder) / 2;
  const s = shadeLeft ? -1 : 1;
  return {
    tip,
    face: `M${x - half} ${base} L${x - r} ${shoulder} Q${x} ${top} ${x + r} ${shoulder} L${x + half} ${base}Z`,
    // The side away from the sun (faint on a low hill), its ridge winding down to the foot.
    shade: `M${x} ${tip} Q${x + (s * r) / 2} ${tip} ${x + s * r} ${shoulder} L${x + s * half} ${base} L${x + s * half * 0.12} ${base} L${x - s * half * 0.08 * v} ${tip + (base - tip) * 0.62} L${x + s * half * 0.1 * v} ${tip + (base - tip) * 0.36}Z`,
  };
}

export function RangeScene({ peaks, active, light, height, id, ground = 34, tall = 0.46, children }: {
  peaks: Peak[];
  /** The mountain the sun is climbing. */
  active: number;
  /** Where the sun and the sky are, 0 (night) to 1 (zenith). */
  light: number;
  height: number;
  /** Unique on the page: names the gradients. */
  id: string;
  /** Height of the dark strip along the bottom. */
  ground?: number;
  /** The tallest mountain, as a share of the height. */
  tall?: number;
  children?: ReactNode;
}) {
  const [w, setW] = useState(350);
  const base = height - ground;
  const slot = w / Math.max(1, peaks.length);
  const half = Math.min(slot * 0.86, 110);
  const max = height * tall;
  const [top, low] = skyAt(light);
  const sunX = slot * (active + 0.5);
  // Many narrow days get low hills, so they don't turn into spikes.
  const floor = Math.min(26, Math.max(8, slot * 0.55));
  // At first light the sun is just coming up behind today's hill.
  const sunY = base - floor + 2 - light * (max - floor + 30);
  return (
    <View style={{ height, backgroundColor: "#17345c", overflow: "hidden" }} onLayout={(e) => setW(e.nativeEvent.layout.width || 350)}>
      <Svg width={w} height={height} style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
        <Defs>
          <LinearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.12" stopColor={top} />
            <Stop offset="0.9" stopColor={low} />
          </LinearGradient>
          <RadialGradient id={`${id}glow`} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#ffe3a8" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#ffc87a" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={w} height={height} fill={`url(#${id}sky)`} />
        {light < 0.5 && STARS.map(([x, y]) => <Circle key={x} cx={x * w} cy={y * base} r={1.1} fill="#ffffff" opacity={(0.5 - light) * 1.3} />)}
        <Path d={`M0 ${base} L0 ${base - 26} L${w * 0.14} ${base - 42} L${w * 0.3} ${base - 22} L${w * 0.52} ${base - 46} L${w * 0.7} ${base - 24} L${w * 0.88} ${base - 40} L${w} ${base - 28} L${w} ${base}Z`} fill={top} opacity={0.3} />
        <Circle cx={sunX} cy={sunY} r={30 + light * 34} fill={`url(#${id}glow)`} />
        <Circle cx={sunX} cy={sunY} r={15} fill={blend("#ffb04a", SUN, light)} />
        {peaks.map((p, i) => {
          const x = slot * (i + 0.5);
          if (p.future) return <Path key={p.key} d={`M${x - half * 0.55} ${base} L${x} ${base - 18} L${x + half * 0.55} ${base}`} fill="none" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="2 4" strokeLinecap="round" />;
          const v = Math.max(0, Math.min(1, p.progress));
          const h = floor + v * (max - floor);
          const now = i === active;
          const m = mountain(x, base, h, half, v, i <= active);
          const y = m.tip;
          const cap = h * 0.3;
          const edge = (half * (cap + y - (base - h))) / h;
          return [
            <Path key={`${p.key}l`} d={m.face} fill={now ? "#3a7db8" : "#2c5a87"} />,
            <Path key={`${p.key}r`} d={m.shade} fill={now ? "#1f4f7d" : "#1a3d62"} opacity={Math.min(1, v * 4)} />,
            v >= 0.999 && <Path key={`${p.key}c`} d={`M${x} ${y} Q${x - half * 0.06} ${y} ${x - half * 0.12} ${base - h * 0.88} L${x - edge} ${y + cap} L${x - edge / 2.4} ${y + cap * 0.72} L${x} ${y + cap * 1.12} L${x + edge / 2.2} ${y + cap * 0.7} L${x + edge} ${y + cap} L${x + half * 0.12} ${base - h * 0.88} Q${x + half * 0.06} ${y} ${x} ${y}Z`} fill={SUN} />,
          ];
        })}
        <Rect x="0" y={base} width={w} height={ground} fill={GROUND} />
      </Svg>
      {children}
    </View>
  );
}
