// Sign-in as a lift. Each filled-in field slides a pair of plates onto the bar
// (in the gym's own colours: 25s are red, 20s blue, 15s yellow) and turns on
// one of the three judges' lights. Signing in presses the bar overhead; three
// white lights means a good lift. Tapping the lifter does a warm-up rep.
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";

import { RangeScene, Txt } from "@/components/ui";
import { RADIUS } from "@/constants/theme";
import { useTween } from "@/hooks/use-tween";

export type LiftPhase = "ready" | "lift" | "good" | "fail";

const PLATES = [
  { color: "#e5484d", r: 34, x: 92 },
  { color: "#3e8bff", r: 30, x: 80 },
  { color: "#ffc145", r: 26, x: 68 },
];
const SKIN = "#f8ccad";
const TOP = "#4f9fee";
const SLEEVE = "#86c2f8";
const LEG = "#3f639c";
const INK = "#14243a";
const HAIR = "#6b4630";

const tap = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
};

function Plates({ on, plate, bar, bend }: { on: boolean; plate: (typeof PLATES)[number]; bar: number; bend: number }) {
  const t = useTween(on ? 1 : 0, 420);
  if (t < 0.01) return null;
  const x = plate.x - (1 - t) * 70;
  const y = bar + bend;
  return (
    <G opacity={Math.min(1, t * 1.6)}>
      {[x, 360 - x].map((cx) => (
        <G key={cx > 180 ? "r" : "l"}>
          <Rect x={cx - 5} y={y - plate.r} width={10} height={plate.r * 2} rx={3.5} fill={plate.color} />
          <Rect x={cx - 5} y={y - plate.r} width={3} height={plate.r * 2} rx={1.5} fill="#ffffff" opacity={0.28} />
        </G>
      ))}
    </G>
  );
}

export function LiftStage({ loaded, total, phase, line, height = 236 }: {
  /** Fields filled in so far, and how many there are. */
  loaded: number;
  total: number;
  phase: LiftPhase;
  /** One short line on what to do next. */
  line: string;
  height?: number;
}) {
  const [reps, setReps] = useState(0);
  const [up, setUp] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const pressing = up || phase === "lift" || phase === "good";
  const lift = useTween(pressing ? 1 : 0, phase === "fail" ? 240 : 460);
  const light = useTween(Math.min(1, (loaded / total) * 0.72 + (phase === "lift" || phase === "good" ? 0.28 : 0)), 700);
  const rep = () => {
    if (up || phase === "lift" || phase === "good") return;
    setUp(true);
    tap();
    timer.current = setTimeout(() => {
      setUp(false);
      setReps((n) => n + 1);
    }, 520);
  };

  // A small knee dip drives the bar up.
  const dip = Math.sin(Math.PI * lift) * 7;
  const bar = 112 - lift * 66 + dip;
  const bend = loaded * 1.6 * (1 + Math.sin(Math.PI * lift));
  const shoulder = 112 + dip;
  const head = 84 + dip;
  const hip = 160 + dip;
  const lights = phase === "good" ? 3 : Math.min(2, loaded);
  const says = reps > 0 && phase === "ready" && loaded === 0 ? (reps < 5 ? `${reps} warm-up ${reps === 1 ? "rep" : "reps"}. Nice.` : reps < 10 ? `${reps} reps. You’re warm.` : `${reps} reps. You came here to train.`) : line;

  return (
    <View style={styles.stage}>
      <RangeScene id="lift" height={height} ground={40} tall={0.4} active={2} light={light}
        peaks={[0.35, 0.6, 0.95, 0.55, 0.75].map((p, i) => ({ key: String(i), progress: p }))}>
        <Pressable onPress={rep} accessibilityRole="button" accessibilityLabel="Do a warm-up rep" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height={height} viewBox="0 0 360 236" aria-hidden>
            {/* The judges' lights. */}
            {[0, 1, 2].map((i) => {
              const on = i < lights;
              const x = 154 + i * 26;
              return (
                <G key={i}>
                  {(on || phase === "fail") && <Circle cx={x} cy={18} r={12} fill={phase === "fail" ? "#ff5d5d" : "#ffffff"} opacity={0.25} />}
                  <Circle cx={x} cy={18} r={7} fill={phase === "fail" ? "#ff5d5d" : on ? "#ffffff" : "#10253f"} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.2} />
                </G>
              );
            })}
            {/* Platform */}
            <Rect x={104} y={205} width={152} height={7} rx={3} fill="#c98d4a" />
            {/* Legs */}
            {[-1, 1].map((s) => (
              <G key={s}>
                <Path d={`M${180 + s * 9} ${hip} L${180 + s * (17 + dip * 0.9)} ${182 + dip * 0.4} L${180 + s * 20} 200`} stroke={LEG} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <Rect x={180 + s * 23 - 13} y={196} width={26} height={10} rx={5} fill="#eaf2fb" />
              </G>
            ))}
            {/* Body, with a sun on the shirt */}
            <Path d={`M160 ${shoulder} Q180 ${shoulder - 8} 200 ${shoulder} L196 ${hip + 4} Q180 ${hip + 10} 164 ${hip + 4}Z`} fill={TOP} stroke={TOP} strokeWidth={10} strokeLinejoin="round" />
            <Circle cx={180} cy={shoulder + 20} r={6} fill="#ffc145" />
            {/* Head */}
            <Rect x={174} y={head + 10} width={12} height={16} fill={SKIN} />
            <Rect x={162} y={head - 19} width={36} height={37} rx={16} fill={SKIN} />
            <Path d={`M162 ${head - 6} Q162 ${head - 21} 180 ${head - 21} Q198 ${head - 21} 198 ${head - 6}Z`} fill={HAIR} />
            <Rect x={162} y={head - 9} width={36} height={5} fill="#ff8a4c" />
            {phase === "fail" ? (
              <>
                <Path d={`M170 ${head} l5 5 m0 -5 l-5 5 M185 ${head} l5 5 m0 -5 l-5 5`} stroke={INK} strokeWidth={2} strokeLinecap="round" />
                <Path d={`M174 ${head + 12} Q180 ${head + 7} 186 ${head + 12}`} stroke={INK} strokeWidth={2} strokeLinecap="round" fill="none" />
              </>
            ) : (
              <>
                <Rect x={170} y={head - lift * 1.5} width={4} height={5} rx={2} fill={INK} />
                <Rect x={186} y={head - lift * 1.5} width={4} height={5} rx={2} fill={INK} />
                {lift > 0.15 && lift < 0.9
                  ? <Rect x={174} y={head + 8} width={12} height={5} rx={2} fill="#ffffff" stroke={INK} strokeWidth={1.4} />
                  : <Path d={`M173 ${head + 8} Q180 ${head + 14} 187 ${head + 8}`} stroke={INK} strokeWidth={2} strokeLinecap="round" fill="none" />}
              </>
            )}
            {/* Bar, bending a little under the load, then plates and hands over it */}
            <Path d={`M52 ${bar + bend} Q116 ${bar} 180 ${bar} Q244 ${bar} 308 ${bar + bend}`} stroke="#d5e0ec" strokeWidth={5} strokeLinecap="round" fill="none" />
            {PLATES.slice(0, total).map((p, i) => <Plates key={p.color} on={i < loaded} plate={p} bar={bar} bend={bend * 0.55} />)}
            {[-1, 1].map((s) => {
              const hx = 180 + s * 38, sx = 180 + s * 20;
              const ex = 180 + s * (44 - lift * 6), ey = shoulder + 25 - lift * 52;
              return (
                <G key={s}>
                  <Line x1={sx} y1={shoulder + 2} x2={ex} y2={ey} stroke={SLEEVE} strokeWidth={13} strokeLinecap="round" />
                  <Line x1={ex} y1={ey} x2={hx} y2={bar} stroke={SKIN} strokeWidth={10} strokeLinecap="round" />
                  <Circle cx={hx} cy={bar} r={7.5} fill={SKIN} stroke={INK} strokeOpacity={0.25} strokeWidth={1} />
                </G>
              );
            })}
          </Svg>
        </Pressable>
        {height > 200 && <View style={styles.line} pointerEvents="none" accessibilityLiveRegion="polite">
          <Txt variant="captionStrong" color="#ffffff" center>{says}</Txt>
        </View>}
      </RangeScene>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { borderRadius: RADIUS.xl, overflow: "hidden" },
  line: { position: "absolute", left: 12, right: 12, bottom: 5, backgroundColor: "transparent" },
});
