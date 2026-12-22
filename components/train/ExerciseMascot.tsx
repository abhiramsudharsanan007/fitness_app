import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

type Point = readonly [number, number];
type Pose = readonly [head: Point, shoulder: Point, elbow: Point, hand: Point, hip: Point, knee: Point, foot: Point, rearKnee?: Point, rearFoot?: Point];
// equipment = what's held (seen side-on, a barbell is a round plate); bench = lying on a flat bench.
// cable = where a machine's cable comes from; bar = a fixed bar the hands hold; seat/sled = the machine's pads.
type Move = {
  start: Pose; middle: Pose; equipment?: "dumbbell" | "barbell" | "handle"; bench?: boolean; hipBench?: boolean; loadAtHip?: boolean;
  cable?: Point; bar?: boolean; seat?: boolean; sled?: boolean;
};

const BRIDGE = {
  start: [[78, 145], [107, 148], [136, 150], [168, 151], [157, 147], [191, 112], [218, 155]],
  middle: [[78, 145], [107, 148], [136, 150], [168, 151], [155, 123], [196, 108], [218, 155]],
} satisfies Move;

const HIP_THRUST = {
  start: [[72, 92], [98, 108], [118, 122], [149, 139], [153, 147], [185, 119], [222, 155]],
  middle: [[72, 98], [98, 106], [120, 112], [151, 106], [159, 107], [214, 111], [222, 155]],
  hipBench: true,
} satisfies Move;

// Side views of the two positions in each movement. The path returns to the
// start before a rep is counted.
const MOVES = {
  squat: {
    start: [[138, 26], [141, 50], [118, 78], [100, 63], [145, 96], [149, 127], [151, 155]],
    middle: [[115, 53], [123, 76], [94, 84], [81, 68], [170, 109], [125, 126], [151, 155]],
  },
  barbellSquat: {
    start: [[138, 26], [141, 50], [163, 71], [152, 46], [145, 96], [149, 127], [151, 155]],
    middle: [[115, 53], [123, 76], [155, 96], [134, 73], [170, 109], [125, 126], [151, 155]],
    equipment: "barbell",
  },
  pushup: {
    start: [[68, 64], [94, 79], [97, 115], [98, 154], [148, 102], [196, 122], [239, 151]],
    middle: [[65, 102], [91, 116], [121, 128], [98, 154], [148, 120], [195, 133], [239, 151]],
  },
  curl: {
    start: [[132, 23], [141, 49], [140, 83], [142, 117], [146, 94], [151, 126], [150, 155]],
    middle: [[132, 23], [141, 49], [140, 83], [113, 58], [146, 94], [151, 126], [150, 155]],
    equipment: "dumbbell",
  },
  bench: {
    start: [[78, 110], [107, 105], [107, 72], [107, 41], [170, 107], [219, 108], [226, 155]],
    middle: [[78, 110], [107, 105], [125, 126], [132, 93], [170, 107], [219, 108], [226, 155]],
    equipment: "barbell",
    bench: true,
  },
  bridge: BRIDGE,
  barbellBridge: { ...BRIDGE, equipment: "barbell", loadAtHip: true },
  singleLegBridge: {
    start: [[78, 145], [107, 148], [136, 150], [168, 151], [157, 147], [161, 98], [190, 123], [192, 109], [218, 155]],
    middle: [[78, 145], [107, 148], [136, 150], [168, 151], [155, 121], [155, 73], [184, 99], [196, 108], [218, 155]],
  },
  hipThrust: HIP_THRUST,
  barbellHipThrust: { ...HIP_THRUST, equipment: "barbell", loadAtHip: true },
  kickback: {
    start: [[67, 85], [96, 104], [97, 130], [97, 154], [158, 105], [161, 149], [203, 151], [158, 149], [199, 151]],
    middle: [[67, 85], [96, 104], [97, 130], [97, 154], [158, 105], [205, 105], [205, 63], [158, 149], [199, 151]],
  },
  deadlift: {
    start: [[104, 74], [122, 92], [125, 117], [128, 141], [160, 108], [136, 131], [151, 155]],
    middle: [[138, 26], [141, 50], [139, 76], [137, 100], [145, 96], [149, 127], [151, 155]],
    equipment: "barbell",
  },
  romanianDeadlift: {
    start: [[138, 26], [141, 50], [139, 76], [137, 100], [145, 96], [149, 127], [151, 155]],
    middle: [[104, 78], [124, 92], [128, 113], [133, 134], [168, 103], [147, 128], [151, 155]],
    equipment: "barbell",
  },
  row: {
    start: [[101, 66], [120, 82], [121, 107], [122, 131], [163, 99], [143, 128], [151, 155]],
    middle: [[101, 66], [120, 82], [143, 74], [136, 98], [163, 99], [143, 128], [151, 155]],
    equipment: "barbell",
  },
  overheadPress: {
    start: [[140, 26], [141, 50], [124, 68], [119, 45], [145, 96], [149, 127], [151, 155]],
    middle: [[136, 27], [141, 50], [148, 27], [151, 5], [145, 96], [149, 127], [151, 155]],
    equipment: "barbell",
  },
  pulldown: {
    start: [[152, 52], [158, 76], [150, 51], [146, 27], [160, 122], [128, 124], [130, 154]],
    middle: [[156, 52], [162, 76], [165, 101], [145, 84], [160, 122], [128, 124], [130, 154]],
    equipment: "handle", cable: [146, -12], seat: true,
  },
  pullup: {
    start: [[137, 48], [146, 68], [143, 44], [140, 20], [148, 114], [142, 143], [167, 150]],
    middle: [[138, 13], [146, 38], [128, 41], [140, 20], [148, 84], [142, 113], [167, 120]],
    bar: true,
  },
  pushdown: {
    start: [[138, 26], [141, 50], [141, 76], [118, 64], [145, 96], [149, 127], [151, 155]],
    middle: [[138, 26], [141, 50], [141, 76], [130, 100], [145, 96], [149, 127], [151, 155]],
    equipment: "handle", cable: [116, -12],
  },
  legPress: {
    start: [[222, 76], [212, 99], [200, 119], [184, 132], [176, 130], [154, 108], [134, 88]],
    middle: [[222, 76], [212, 99], [200, 119], [184, 132], [176, 130], [180, 102], [152, 104]],
    sled: true,
  },
} satisfies Record<string, Move>;

export type MascotMove = keyof typeof MOVES;

const MOVEMENT_NAMES: Record<string, MascotMove> = {
  squat: "squat", bodyweightsquat: "squat", airsquat: "squat",
  barbellsquat: "barbellSquat", barbellbacksquat: "barbellSquat", backsquat: "barbellSquat",
  pushup: "pushup", pushups: "pushup",
  dumbbellcurl: "curl", dumbbellbicepcurl: "curl",
  benchpress: "bench", barbellbenchpress: "bench", barbellbenchpressmediumgrip: "bench",
  deadlift: "deadlift", barbelldeadlift: "deadlift", conventionaldeadlift: "deadlift",
  romaniandeadlift: "romanianDeadlift", barbellromaniandeadlift: "romanianDeadlift", rdl: "romanianDeadlift",
  barbellrow: "row", bentoverrow: "row", bentoverbarbellrow: "row",
  overheadpress: "overheadPress", barbelloverheadpress: "overheadPress", ohp: "overheadPress", militarypress: "overheadPress", standingmilitarypress: "overheadPress",
  latpulldown: "pulldown", latpulldowns: "pulldown", widegriplatpulldown: "pulldown",
  pullup: "pullup", pullups: "pullup",
  tricepspushdown: "pushdown", triceppushdown: "pushdown", tricepspushdowns: "pushdown",
  legpress: "legPress",
  glutebridge: "bridge", bodyweightglutebridge: "bridge", buttliftbridge: "bridge",
  barbellglutebridge: "barbellBridge",
  singlelegglutebridge: "singleLegBridge", singlelegbridge: "singleLegBridge",
  hipthrust: "hipThrust", bodyweighthipthrust: "hipThrust", barbellhipthrust: "barbellHipThrust",
  glutekickback: "kickback", kneelingglutekickback: "kickback", donkeykick: "kickback", donkeykicks: "kickback",
};

export const mascotFor = (name: string): MascotMove | undefined => MOVEMENT_NAMES[name.toLowerCase().replace(/[^a-z0-9]/g, "")];

const FLOOR = "#575172";
const SKIN = "#F8CCAD";
const TOP = "#A797FA";
const LEG = "#5E61C0";
const SHOE = "#E5E3FF";
const INK = "#24203D";
const LABELS: Record<MascotMove, string> = {
  squat: "a bodyweight squat", barbellSquat: "a barbell squat", pushup: "a push-up", curl: "a dumbbell curl", bench: "a bench press",
  bridge: "a glute bridge", barbellBridge: "a barbell glute bridge", singleLegBridge: "a single-leg glute bridge",
  hipThrust: "a hip thrust", barbellHipThrust: "a barbell hip thrust", kickback: "a glute kickback",
  deadlift: "a deadlift", romanianDeadlift: "a Romanian deadlift", row: "a barbell row", overheadPress: "an overhead press",
  pulldown: "a lat pulldown", pullup: "a pull-up", pushdown: "a triceps pushdown", legPress: "a leg press",
};

function mix(a: Point, b: Point, cycle: number) {
  "worklet";
  const phase = (1 - Math.cos(cycle * 2 * Math.PI)) / 2;
  return [a[0] + (b[0] - a[0]) * phase, a[1] + (b[1] - a[1]) * phase];
}

function jointAt(pose: Pose, point: number): Point {
  "worklet";
  return pose[point] ?? (point === 7 ? pose[5] : pose[6]);
}

function Limb({ move, from, to, stroke, color, progress, offset = 0 }: {
  move: Move; from: number; to: number; stroke: number; color: string; progress: SharedValue<number>; offset?: number;
}) {
  const style = useAnimatedStyle(() => {
    const [x1, y1] = mix(jointAt(move.start, from), jointAt(move.middle, from), progress.value);
    const [x2, y2] = mix(jointAt(move.start, to), jointAt(move.middle, to), progress.value);
    const dx = x2 - x1, dy = y2 - y1;
    const width = Math.hypot(dx, dy) + stroke;
    return {
      left: (x1 + x2 - width) / 2 + offset, top: (y1 + y2 - stroke) / 2 - offset / 2, width,
      transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
    };
  });
  return <Animated.View style={[styles.part, { height: stroke, borderRadius: stroke / 2, backgroundColor: color }, style]} />;
}

function Joint({ move, point, width, height, progress, children, lift = 0 }: {
  move: Move; point: number; width: number; height: number; progress: SharedValue<number>; children: React.ReactNode; lift?: number;
}) {
  const style = useAnimatedStyle(() => {
    const [x, y] = mix(jointAt(move.start, point), jointAt(move.middle, point), progress.value);
    return { transform: [{ translateX: x - width / 2 }, { translateY: y - height / 2 - lift }] };
  });
  return <Animated.View style={[styles.part, { left: 0, top: 0, width, height }, style]}>{children}</Animated.View>;
}

/** A machine's cable, from its fixed top to the hand. */
function Cable({ move, from, progress }: { move: Move; from: Point; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const [x, y] = mix(move.start[3], move.middle[3], progress.value);
    const dx = x - from[0], dy = y - from[1];
    const width = Math.hypot(dx, dy);
    return { left: (x + from[0] - width) / 2, top: (y + from[1] - 2) / 2, width, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] };
  });
  return <Animated.View style={[styles.part, { height: 2, backgroundColor: "#8E88B0" }, style]} />;
}

export function MascotFace() {
  return (
    <View style={styles.head}>
      <View style={styles.headband} />
      <View style={styles.eye} />
      <View style={[styles.eye, { left: 14 }]} />
      <View style={styles.smile} />
    </View>
  );
}

export function ExerciseMascot({ movement, seconds, middle }: { movement: MascotMove; seconds: number | null; middle: boolean }) {
  const move: Move = MOVES[movement];
  const progress = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(300);

  useEffect(() => {
    cancelAnimation(progress);
    progress.value = middle ? 0.5 : 0;
    if (seconds && !reducedMotion) {
      progress.value = 0;
      progress.value = withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1);
    }
    return () => cancelAnimation(progress);
  }, [progress, seconds, middle, reducedMotion]);

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Zenith mascot demonstrating ${LABELS[movement]}`}
      onLayout={(event) => setWidth(Math.min(300, event.nativeEvent.layout.width))}
      style={styles.stage}
    >
      <View style={[styles.canvas, { transform: [{ scale: width / 300 }] }]}>
        <View style={styles.halo} />
        <View style={styles.floor} />
        {["left", "center", "right"].map((mark, i) => <View key={mark} style={[styles.floorMark, { left: 82 + i * 65 }]} />)}
        {(move.bench || move.hipBench) && (
          <View style={styles.bench}>
            <View style={[styles.benchPad, move.hipBench && { width: 62 }]} />
            <View style={styles.benchLeg} />
            <View style={[styles.benchLeg, { left: move.hipBench ? 48 : 112 }]} />
          </View>
        )}
        {move.seat && <><View style={styles.seatPost} /><View style={styles.seat} /></>}
        {move.sled && <><View style={styles.backrest} /><View style={styles.sledPost} /></>}
        {move.bar && <><View style={styles.barPost} /><View style={styles.fixedBar} /></>}
        {move.cable && <Cable move={move} from={move.cable} progress={progress} />}
        <Limb move={move} from={4} to={7} stroke={15} color="#494B9A" progress={progress} offset={7} />
        <Limb move={move} from={7} to={8} stroke={11} color="#494B9A" progress={progress} offset={7} />
        {move.start[8] && <Joint move={move} point={8} width={23} height={10} progress={progress}><View style={[styles.shoe, { opacity: 0.7 }]} /></Joint>}
        <Limb move={move} from={4} to={5} stroke={17} color={LEG} progress={progress} />
        <Limb move={move} from={5} to={6} stroke={13} color={LEG} progress={progress} />
        <Joint move={move} point={6} width={24} height={11} progress={progress}><View style={styles.shoe} /></Joint>
        <Limb move={move} from={0} to={1} stroke={10} color={SKIN} progress={progress} />
        <Limb move={move} from={1} to={4} stroke={26} color={TOP} progress={progress} />
        <Limb move={move} from={1} to={2} stroke={13} color="#C0AEFF" progress={progress} />
        <Limb move={move} from={2} to={3} stroke={10} color={SKIN} progress={progress} />
        <Joint move={move} point={0} width={29} height={28} progress={progress}>
          <MascotFace />
        </Joint>
        {move.sled && <Joint move={move} point={6} width={8} height={52} progress={progress}><View style={styles.sledPlate} /></Joint>}
        {move.equipment === "handle" && <Joint move={move} point={3} width={30} height={6} progress={progress}><View style={styles.handle} /></Joint>}
        {move.equipment === "dumbbell" && <Joint move={move} point={3} width={27} height={18} progress={progress}>
          <View style={styles.bar} /><View style={styles.plate} /><View style={[styles.plate, { right: 0 }]} />
        </Joint>}
        {move.equipment === "barbell" && <Joint move={move} point={move.loadAtHip ? 4 : 3} lift={move.loadAtHip ? 9 : 0} width={28} height={28} progress={progress}>
          <View style={styles.barbellPlate}><View style={styles.barbellHub} /></View>
        </Joint>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { height: 202, alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: 18, backgroundColor: "#201D39" },
  canvas: { width: 300, height: 176 },
  part: { position: "absolute" },
  halo: { position: "absolute", top: 13, left: 79, width: 142, height: 142, borderRadius: 80, backgroundColor: "#2D2851", borderColor: "#3E3864", borderWidth: 1 },
  floor: { position: "absolute", left: 42, right: 42, top: 161, height: 2, borderRadius: 2, backgroundColor: FLOOR },
  floorMark: { position: "absolute", top: 167, width: 8, height: 2, borderRadius: 2, backgroundColor: FLOOR },
  head: { width: 29, height: 28, borderRadius: 13, backgroundColor: SKIN, borderWidth: 1, borderColor: INK, overflow: "hidden" },
  headband: { height: 8, backgroundColor: INK },
  eye: { position: "absolute", top: 12, left: 5, width: 3, height: 4, borderRadius: 2, backgroundColor: INK },
  smile: { position: "absolute", top: 18, left: 8, width: 7, height: 4, borderBottomWidth: 1.5, borderColor: INK, borderRadius: 3 },
  shoe: { flex: 1, borderRadius: 6, backgroundColor: SHOE, borderBottomWidth: 2, borderColor: TOP },
  bench: { position: "absolute", left: 65, top: 119, width: 148, height: 43 },
  benchPad: { width: 138, height: 9, borderRadius: 4, backgroundColor: "#8174A8" },
  benchLeg: { position: "absolute", left: 17, top: 7, width: 7, height: 36, borderRadius: 3, backgroundColor: FLOOR },
  seat: { position: "absolute", left: 140, top: 133, width: 44, height: 8, borderRadius: 4, backgroundColor: "#8174A8" },
  seatPost: { position: "absolute", left: 158, top: 138, width: 8, height: 24, backgroundColor: FLOOR },
  backrest: { position: "absolute", left: 171, top: 125, width: 70, height: 9, borderRadius: 4, backgroundColor: "#8174A8", transform: [{ rotate: "-40deg" }] },
  sledPost: { position: "absolute", left: 200, top: 138, width: 8, height: 24, backgroundColor: FLOOR },
  sledPlate: { flex: 1, borderRadius: 4, backgroundColor: "#E6AA75", transform: [{ translateX: -7 }, { translateY: -6 }, { rotate: "45deg" }] },
  barPost: { position: "absolute", left: 138, top: -14, width: 4, height: 34, backgroundColor: FLOOR },
  fixedBar: { position: "absolute", left: 133, top: 13, width: 14, height: 14, borderRadius: 7, backgroundColor: "#8E88B0", borderWidth: 2, borderColor: SHOE },
  handle: { flex: 1, borderRadius: 3, backgroundColor: "#E6AA75" },
  bar: { width: 27, height: 4, top: 7, borderRadius: 2, backgroundColor: SHOE },
  plate: { position: "absolute", top: 0, width: 6, height: 18, borderRadius: 3, backgroundColor: "#E6AA75" },
  barbellPlate: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#E6AA75", borderWidth: 2, borderColor: "#B97F52", alignItems: "center", justifyContent: "center" },
  barbellHub: { width: 8, height: 8, borderRadius: 4, backgroundColor: SHOE },
});
