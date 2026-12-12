import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { Button, Row, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import poses from "@/lib/mascot-poses.json";
import { MascotFace } from "./ExerciseMascot";

type Frame = number[];
type PoseMap = Record<string, Frame[] | undefined>;
const POSES: PoseMap = poses;
const STAGE = "#201D39";
const TOP = "#A797FA";
const SKIN = "#F8CCAD";
const DARK = "#6661BD";
const LIGHT = "#E5E3FF";

// The catalog lists these three exercises without photographs. Their arm
// positions were drawn from the written setup and sequence.
const BELL_FRONT = [120, 71, 180, 71, 142, 55, 158, 55];
const BELL_LEFT = [115, 51, 151, 49, 121, 33, 132, 32];
const BELL_BACK = [128, 27, 173, 27, 145, 45, 156, 45];
const BELL_RIGHT = [149, 49, 185, 51, 168, 32, 179, 33];
const BELL_TOP = [135, 30, 165, 30, 144, 10, 156, 10];
const bellPose = (arms: number[]): Frame =>
  [150, 49, 129, 66, 171, 66, ...arms, 139, 104, 161, 104, 137, 127, 164, 127, 136, 151, 165, 151, 129, 155, 172, 155];

const MANUAL: PoseMap = {
  Kettlebell_Halo: [BELL_FRONT, BELL_LEFT, BELL_BACK, BELL_RIGHT, BELL_FRONT].map(bellPose),
  Kettlebell_Halo_With_Overhead_Extension: [BELL_FRONT, BELL_LEFT, BELL_BACK, BELL_TOP, BELL_BACK, BELL_RIGHT, BELL_FRONT].map(bellPose),
  Kettlebell_Overhead_Triceps_Extension: [BELL_TOP, BELL_BACK].map(bellPose),
};

function interpolateFrame(frames: Frame[], index: number, value: number) {
  "worklet";
  if (frames.length === 1) return frames[0][index];
  if (frames.length === 2) {
    const phase = (1 - Math.cos(value * 2 * Math.PI)) / 2;
    return frames[0][index] + (frames[1][index] - frames[0][index]) * phase;
  }
  const frame = value * (frames.length - 1);
  const from = Math.min(Math.floor(frame), frames.length - 2);
  const phase = (1 - Math.cos((frame - from) * Math.PI)) / 2;
  return frames[from][index] + (frames[from + 1][index] - frames[from][index]) * phase;
}

// Each endpoint can be a joint or the midpoint of two joints.
type Endpoint = number | [number, number];

function axis(frames: Frame[], point: Endpoint, offset: number, value: number): number {
  "worklet";
  if (typeof point === "number") return interpolateFrame(frames, point * 2 + offset, value);
  return (interpolateFrame(frames, point[0] * 2 + offset, value) + interpolateFrame(frames, point[1] * 2 + offset, value)) / 2;
}

function Bone({ frames, from, to, progress, width, color }: {
  frames: Frame[]; from: Endpoint; to: Endpoint; progress: SharedValue<number>; width: number; color: string;
}) {
  const style = useAnimatedStyle(() => {
    const ax = axis(frames, from, 0, progress.value), ay = axis(frames, from, 1, progress.value);
    const bx = axis(frames, to, 0, progress.value), by = axis(frames, to, 1, progress.value);
    const length = Math.hypot(bx - ax, by - ay) + width;
    return {
      width: length, left: (ax + bx - length) / 2, top: (ay + by - width) / 2,
      transform: [{ rotate: `${Math.atan2(by - ay, bx - ax)}rad` }],
    };
  });
  return <Animated.View style={[styles.part, { height: width, borderRadius: width / 2, backgroundColor: color }, style]} />;
}

const LIMBS = [
  { from: 2, to: 4, width: 10, color: DARK },
  { from: 4, to: 6, width: 7, color: "#CCA691" },
  { from: 8, to: 10, width: 13, color: "#464493" },
  { from: 10, to: 12, width: 9, color: "#464493" },
  { from: 12, to: 14, width: 7, color: "#ACA9DF" },
  { from: 7, to: 9, width: 14, color: DARK },
  { from: 9, to: 11, width: 10, color: DARK },
  { from: 11, to: 13, width: 8, color: LIGHT },
] as const;

/** What the figure holds, from the library's equipment field. */
export type Held = "barbell" | "dumbbell" | "kettlebell" | null;
export const heldFor = (equipment?: string): Held =>
  equipment === "barbell" || equipment === "e-z curl bar" ? "barbell" : equipment === "dumbbell" ? "dumbbell" : null;

const BAR = 128; // a bar wider than the shoulders, plates at both ends

/** A barbell through both hands, turning with them. */
function Barbell({ frames, progress }: { frames: Frame[]; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const ax = axis(frames, 5, 0, progress.value), ay = axis(frames, 5, 1, progress.value);
    const bx = axis(frames, 6, 0, progress.value), by = axis(frames, 6, 1, progress.value);
    const angle = Math.atan2(by - ay, bx - ax);
    // Keep the bar level-ish when the hands cross over in a side-on photo.
    const level = Math.abs(angle) > Math.PI / 2 ? angle - Math.sign(angle) * Math.PI : angle;
    return { left: (ax + bx) / 2 - BAR / 2, top: (ay + by) / 2 - 11, transform: [{ rotate: `${level}rad` }] };
  });
  return (
    <Animated.View style={[styles.part, styles.barbell, style]}>
      <View style={styles.barbellBar} />
      <View style={[styles.barbellPlate, { left: 0 }]} />
      <View style={[styles.barbellPlate, { left: 9 }]} />
      <View style={[styles.barbellPlate, { right: 9 }]} />
      <View style={[styles.barbellPlate, { right: 0 }]} />
    </Animated.View>
  );
}

/** A small dumbbell in one hand. */
function Dumbbell({ frames, hand, progress }: { frames: Frame[]; hand: 5 | 6; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: axis(frames, hand, 0, progress.value) - 11 }, { translateY: axis(frames, hand, 1, progress.value) - 6 }],
  }));
  return (
    <Animated.View style={[styles.part, styles.dumbbell, style]}>
      <View style={styles.dumbbellBar} />
      <View style={[styles.dumbbellPlate, { left: 0 }]} />
      <View style={[styles.dumbbellPlate, { right: 0 }]} />
    </Animated.View>
  );
}

function PoseStage({ name, poses: frames, seconds, middle, held }: {
  name: string; poses: Frame[]; seconds: number | null; middle: boolean; held: Held;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const [width, setWidth] = useState(300);
  const head = useAnimatedStyle(() => {
    return { transform: [{ translateX: axis(frames, 0, 0, progress.value) - 14.5 }, { translateY: axis(frames, 0, 1, progress.value) - 13 }] };
  });
  const bell = useAnimatedStyle(() => {
    return { transform: [{ translateX: axis(frames, [5, 6], 0, progress.value) - 7 }, { translateY: axis(frames, [5, 6], 1, progress.value) - 7 }] };
  });

  useEffect(() => {
    cancelAnimation(progress);
    progress.value = middle ? 0.5 : 0;
    if (seconds && !reduced) {
      progress.value = 0;
      progress.value = withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1);
    }
    return () => cancelAnimation(progress);
  }, [middle, progress, reduced, seconds]);

  return (
    <View
      style={styles.stage}
      accessibilityRole="image"
      accessibilityLabel={`Zenith mascot showing ${name}`}
      onLayout={(event) => setWidth(Math.min(300, event.nativeEvent.layout.width))}
    >
      <View style={[styles.canvas, { transform: [{ scale: width / 300 }] }]}>
        <View style={styles.halo} />
        {LIMBS.map((part) => <Bone key={part.from * 16 + part.to} frames={frames} progress={progress} {...part} />)}
        <Bone frames={frames} from={0} to={[1, 2]} progress={progress} width={10} color={SKIN} />
        <Bone frames={frames} from={[1, 2]} to={[7, 8]} progress={progress} width={24} color={TOP} />
        <Bone frames={frames} from={1} to={2} progress={progress} width={14} color={TOP} />
        <Bone frames={frames} from={7} to={8} progress={progress} width={15} color={DARK} />
        <Bone frames={frames} from={1} to={3} progress={progress} width={11} color={TOP} />
        <Bone frames={frames} from={3} to={5} progress={progress} width={8} color={SKIN} />
        {held === "barbell" && <Barbell frames={frames} progress={progress} />}
        <Animated.View style={[styles.part, head]}><MascotFace /></Animated.View>
        {held === "dumbbell" && <><Dumbbell frames={frames} hand={5} progress={progress} /><Dumbbell frames={frames} hand={6} progress={progress} /></>}
        {held === "kettlebell" && <Animated.View style={[styles.part, bell]}><View style={styles.kettlebell} /></Animated.View>}
      </View>
    </View>
  );
}

export function CatalogMascot({ id, name, equipment, pace = null, hold = false }: {
  id?: string; name: string; equipment?: string; pace?: number | null; hold?: boolean;
}) {
  const manual = id ? MANUAL[id] : undefined;
  const frames = manual ?? (id ? POSES[id] : undefined);
  const reduced = useReducedMotion();
  const [middle, setMiddle] = useState(false);
  const [playing, setPlaying] = useState(false);
  const multiple = (frames?.length ?? 0) > 1;

  useEffect(() => {
    if (pace !== null) {
      setMiddle(false);
      setPlaying(false);
    }
  }, [pace]);

  if (!frames?.length) {
    return (
      <Row gap={SPACE.sm} style={styles.coach}>
        <MascotFace />
        <Txt variant="caption" tone="muted" style={styles.coachText}>Follow the steps below for this exercise.</Txt>
      </Row>
    );
  }

  return (
    <>
      <PoseStage name={name} poses={frames} seconds={multiple && !hold ? pace ?? (playing ? 3 : null) : null} middle={pace === null && middle} held={manual ? "kettlebell" : heldFor(equipment)} />
      {multiple && pace === null && (
        <Row gap={SPACE.xs} wrap>
          {!reduced && !hold && <Button label={playing ? "Pause mascot" : "Play mascot"} icon={playing ? undefined : "play"} variant="secondary" size="sm" onPress={() => setPlaying(!playing)} />}
          <Button label="Start pose" variant={!middle ? "secondary" : "plain"} size="sm" onPress={() => { setPlaying(false); setMiddle(false); }} />
          <Button label={hold ? "Held pose" : "Mid-rep pose"} variant={middle ? "secondary" : "plain"} size="sm" onPress={() => { setPlaying(false); setMiddle(true); }} />
        </Row>
      )}
      <Txt variant="footnote" tone="muted">Illustrated {multiple ? "poses" : "pose"}. Use the steps for setup and equipment placement.</Txt>
    </>
  );
}

const styles = StyleSheet.create({
  stage: { height: 185, alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: 18, backgroundColor: STAGE },
  canvas: { width: 300, height: 176 },
  part: { position: "absolute" },
  kettlebell: { width: 14, height: 13, borderRadius: 5, backgroundColor: "#E6AA75" },
  // Plates in the same warm tone as the hand-drawn moves (ExerciseMascot).
  barbell: { width: BAR, height: 22, justifyContent: "center" },
  barbellBar: { height: 4, borderRadius: 2, backgroundColor: LIGHT },
  barbellPlate: { position: "absolute", top: 0, width: 7, height: 22, borderRadius: 3, backgroundColor: "#E6AA75", borderWidth: 1, borderColor: "#B97F52" },
  dumbbell: { width: 22, height: 12, justifyContent: "center" },
  dumbbellBar: { height: 3, borderRadius: 2, backgroundColor: LIGHT },
  dumbbellPlate: { position: "absolute", top: 0, width: 6, height: 12, borderRadius: 2, backgroundColor: "#E6AA75" },
  halo: { position: "absolute", top: 16, left: 80, width: 140, height: 140, borderRadius: 70, backgroundColor: "#2D2851", borderColor: "#3E3864", borderWidth: 1 },
  coach: { padding: SPACE.sm, borderRadius: 12 },
  coachText: { flex: 1 },
});
