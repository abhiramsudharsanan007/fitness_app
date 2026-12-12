// One drawn figure for every body in the app: front view, with "fat" and
// "muscle" settings (0–1) that change its shape. The goal cards, the "where
// are you now" picker and the now → target picture all use it, so they always
// match, and it can glide between shapes when a choice changes (useTween).
// A soft silhouette on purpose: it shows a shape, not a person.
import { memo, type ReactNode } from "react";
import { Platform } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Line, Path, Stop } from "react-native-svg";

import { useTween } from "@/hooks/use-tween";
import type { Sex } from "@/lib/health";

export interface FigureShape {
  /** 0 very lean … 1 high body fat. */
  fat: number;
  /** 0 little muscle … 1 very muscular. */
  muscle: number;
}

/** A body-fat % as the figure's fat setting, per sex. */
export function fatFromBf(sex: Sex, bf: number) {
  const [lo, hi] = sex === "male" ? [7, 40] : [15, 48];
  return Math.min(1, Math.max(0, (bf - lo) / (hi - lo)));
}

type Pt = [number, number];

/** A smooth path through points (Catmull-Rom as cubic Béziers). */
function smooth(points: Pt[], closed = true) {
  const n = points.length;
  const at = (i: number) => points[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  let d = `M${points[0][0].toFixed(2)},${points[0][1].toFixed(2)}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return closed ? d + "Z" : d;
}

const CX = 50;

/** A limb outline through joints [x, y, half-width], smooth and capped at both ends. */
function limb(joints: [number, number, number][]) {
  const n = joints.length;
  const dir = (i: number) => {
    const a = joints[Math.max(0, i - 1)];
    const b = joints[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len] as const;
  };
  const left: Pt[] = [];
  const right: Pt[] = [];
  joints.forEach(([x, y, r], i) => {
    const [dx, dy] = dir(i);
    left.push([x - dy * r, y + dx * r]);
    right.push([x + dy * r, y - dx * r]);
  });
  const [ex, ey] = dir(n - 1);
  const [sx, sy] = dir(0);
  const end: Pt = [joints[n - 1][0] + ex * joints[n - 1][2] * 0.9, joints[n - 1][1] + ey * joints[n - 1][2] * 0.9];
  const start: Pt = [joints[0][0] - sx * joints[0][2] * 0.7, joints[0][1] - sy * joints[0][2] * 0.7];
  return smooth([start, ...left, end, ...right.reverse()]);
}

const flip = (path: [number, number, number][]) => path.map(([x, y, r]): [number, number, number] => [2 * CX - x, y, r]);

function build(sex: Sex, fat: number, muscle: number) {
  const f = sex === "female";
  const neck = 4.4 + fat * 1.8 + muscle * 1.8;
  const shoulder = (f ? 15 : 17.5) + muscle * (f ? 3 : 6) + fat * 3;
  const chest = (f ? 14 : 15.5) + muscle * (f ? 1.5 : 4) + fat * 5.5;
  const waist = (f ? 10 : 12.5) + fat * (f ? 10 : 13) + muscle * 0.8;
  const belly = waist + fat * fat * (f ? 3 : 5);
  const hip = (f ? 16.5 : 13.5) + fat * (f ? 9 : 6.5) + muscle * 1;

  // Right half of the torso, top to bottom; the left half mirrors it.
  const right: Pt[] = [
    [CX + neck, 24],
    [CX + neck + 0.8, 33],
    [CX + shoulder - 4, 36.5],
    [CX + shoulder, 41],
    [CX + chest + 0.5, 51],
    [CX + (chest + waist) / 2 + (f ? -0.5 : muscle * 0.6), 62],
    [CX + waist, 72],
    [CX + belly, 81],
    [CX + hip, 92],
    [CX + hip - 1.5, 101],
    [CX + 2, 105],
  ];
  const left = right.map(([x, y]): Pt => [2 * CX - x, y]).reverse();
  const torso = smooth([...right, ...left]);

  // Arms hang slightly away from the body; fat and muscle thicken them.
  const sh = CX + shoulder - 2.5;
  const delt = 4.2 + muscle * 3.4 + fat * 2.4;
  const upper = 3.4 + muscle * 3 + fat * 3;
  const fore = 2.7 + muscle * 1.6 + fat * 1.8;
  const out = fat * 3.5 + muscle * 2;
  const arm: [number, number, number][] = [
    [sh, 42, delt],
    [sh + 2 + out * 0.5, 55, upper],
    [sh + 3.5 + out, 70, fore * 0.95],
    [sh + 5 + out, 82, fore],
    [sh + 6.5 + out, 96, fore * 0.62],
    [sh + 7 + out, 103, fore * 0.75],
  ];

  // Legs: thigh, knee, calf, ankle.
  const lx = CX + 4.5 + hip * 0.3;
  const thigh = 6.4 + fat * (f ? 7 : 5.5) + muscle * 2.8;
  const calf = 3.9 + fat * 2.2 + muscle * 1.8;
  const leg: [number, number, number][] = [
    [lx, 100, thigh],
    [lx + 0.5, 118, thigh * 0.85],
    [lx + 0.5, 141, calf * 0.9],
    [lx + 0.2, 154, calf * 1.12],
    [lx - 0.3, 180, calf * 0.55],
    [lx + 2, 186, calf * 0.6],
  ];
  return { torso, arm: limb(arm), armL: limb(flip(arm)), leg: limb(leg), legL: limb(flip(leg)), sh, lx, chest, waist };
}


export const BodyFigure = memo(function BodyFigure({
  sex,
  fat,
  muscle,
  size = 120,
  color = "#ffffff",
  detail = "rgba(52, 36, 120, 0.28)",
  glide = true,
  id = "fig",
  view = "front",
  overlay,
}: FigureShape & {
  sex: Sex;
  /** Height in pixels; the width is half of it. */
  size?: number;
  color?: string;
  /** Colour of the muscle lines. */
  detail?: string;
  /** Glide to new shapes (off for still pictures in a list). */
  glide?: boolean;
  /** Unique per figure on a screen (gradient ids). */
  id?: string;
  view?: "front" | "back";
  overlay?: ReactNode;
}) {
  const fatT = useTween(fat, 420);
  const muscleT = useTween(muscle, 420);
  const F = glide ? fatT : fat;
  const M = glide ? muscleT : muscle;
  const s = build(sex, F, M);
  // Muscle lines show when lean and muscular enough.
  const def = Math.max(0, Math.min(1, M * 1.4 - F * 1.6 + 0.1));
  const grad = `${id}-g`;
  const fill = `url(#${grad})`;

  return (
    // Decorative: the card around it carries the label. On the web,
    // react-native-svg would write `accessible` into the page as-is.
    <Svg width={size / 2} height={size} viewBox="0 0 100 200" {...(Platform.OS === "web" ? { "aria-hidden": true } : { accessible: false })}>
      <Defs>
        <LinearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0.86} />
        </LinearGradient>
      </Defs>
      {/* Legs and arms first; the torso covers their joins. */}
      <Path d={s.leg} fill={fill} />
      <Path d={s.legL} fill={fill} />
      <Path d={s.arm} fill={fill} />
      <Path d={s.armL} fill={fill} />
      <Path d={s.torso} fill={fill} />
      <Circle cx={CX} cy={16.5} r={10 + F * 0.8} fill={color} />

      {view === "back" && (
        <>
          <Line x1={50} y1={35} x2={50} y2={91} stroke={detail} strokeWidth={1.25} />
          <Path d="M34 49 Q40 64 48 68 M66 49 Q60 64 52 68 M35 88 Q41 84 48 91 M65 88 Q59 84 52 91" stroke={detail} strokeWidth={1.2} fill="none" />
        </>
      )}
      {view === "front" && def > 0.02 && (
        <>
          {/* Chest line, centre line and abs; deltoid and quad hints. */}
          <Path
            d={
              sex === "female"
                ? `M${CX - s.chest + 4},55 Q${CX - 6},61 ${CX},56 Q${CX + 6},61 ${CX + s.chest - 4},55`
                : `M${CX - s.chest + 3},53 Q${CX - 6},57 ${CX},52 Q${CX + 6},57 ${CX + s.chest - 3},53`
            }
            stroke={detail}
            strokeWidth={0.9}
            fill="none"
            opacity={def}
          />
          <Line x1={CX} y1={58} x2={CX} y2={88} stroke={detail} strokeWidth={0.7} opacity={def} />
          {[64, 71, 78].map((y) => (
            <Line key={y} x1={CX - 5} y1={y} x2={CX + 5} y2={y + 0.5} stroke={detail} strokeWidth={0.6} opacity={def * 0.85} />
          ))}
          <Path d={`M${CX - s.waist + 1},74 Q${CX - 7},88 ${CX - 2},97`} stroke={detail} strokeWidth={0.7} fill="none" opacity={def * 0.8} />
          <Path d={`M${CX + s.waist - 1},74 Q${CX + 7},88 ${CX + 2},97`} stroke={detail} strokeWidth={0.7} fill="none" opacity={def * 0.8} />
          <Path d={`M${s.sh - 1},40 Q${s.sh + 3},47 ${s.sh + 1.5},54`} stroke={detail} strokeWidth={0.7} fill="none" opacity={def} />
          <Path d={`M${2 * CX - s.sh + 1},40 Q${2 * CX - s.sh - 3},47 ${2 * CX - s.sh - 1.5},54`} stroke={detail} strokeWidth={0.7} fill="none" opacity={def} />
          <Path d={`M${s.lx - 1},112 Q${s.lx + 2},124 ${(s.lx + 0.5)},134`} stroke={detail} strokeWidth={0.7} fill="none" opacity={def * 0.8} />
          <Path d={`M${2 * CX - s.lx + 1},112 Q${2 * CX - s.lx - 2},124 ${2 * CX - (s.lx + 0.5)},134`} stroke={detail} strokeWidth={0.7} fill="none" opacity={def * 0.8} />
        </>
      )}
      {overlay}
    </Svg>
  );
});
