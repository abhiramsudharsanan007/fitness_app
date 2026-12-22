// Dusk scenes behind Today's Steps, Food, Sleep and Water tiles. Each is a
// still background plus one or two layers that move slowly and quietly: the
// sun's glow breathes, footprints shimmer, steam rises, stars twinkle, the
// moon and the drop float, bubbles drift up. With reduced motion everything
// stays still. Drawn in SVG so they stay sharp at any size; every layer uses
// the same viewBox, so the pieces line up. `ART_BG` is each scene's colour
// behind the text, so contrast checks and the first paint match the picture.
import { ReactNode, useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  interpolate,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Mask, Path, Rect, Stop } from "react-native-svg";

export const ART_BG = {
  steps: "#172b5c",
  water: "#173a7c",
  food: "#47205a",
  sleep: "#2b2a7a",
  activity: "#1c1a4a",
  exercise: "#4a1838",
  weight: "#123a4a",
  mood: "#33276e",
} as const;

/** On half-width tiles the text needs the whole width, so the lower part of the picture fades into its colour. */
export function ArtFade({ color, high }: { color: string; /** The text starts higher up (a button sits under it). */ high?: boolean }) {
  const id = `fade${color.slice(1)}${high ? "h" : ""}`;
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={high ? "0" : "0.2"} stopColor={color} stopOpacity={0} />
          <Stop offset={high ? "0.36" : "0.5"} stopColor={color} stopOpacity={0.94} />
          <Stop offset="1" stopColor={color} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** 0 → 1 over `ms`, forever: back and forth (`yoyo`) or starting over. Stays at 0 with reduced motion. */
function useLoop(ms: number, yoyo = true) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    t.value = withRepeat(withTiming(1, { duration: ms, easing: yoyo ? Easing.inOut(Easing.sin) : Easing.linear }), -1, yoyo);
  }, [ms, yoyo, reduce, t]);
  return t;
}

/** One full-size picture layer. `style` moves it as a whole. */
function Layer({ children, style }: { children: ReactNode; style?: object }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 360 180" preserveAspectRatio="xMaxYMid slice">
        {children}
      </Svg>
    </Animated.View>
  );
}

const useFloat = (t: SharedValue<number>, px: number) => useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(t.value, [0, 1], [-px, px]) }] }));
const useBreathe = (t: SharedValue<number>, lo: number, hi: number) => useAnimatedStyle(() => ({ opacity: interpolate(t.value, [0, 1], [lo, hi]) }));
/** Rises `px` while fading in and out, then starts again (steam, bubbles). */
const useRise = (t: SharedValue<number>, px: number) =>
  useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.25, 0.75, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(t.value, [0, 1], [px / 2, -px / 2]) }],
  }));

// Footprints climbing a hill towards a low sun.
const PRINTS = Array.from({ length: 7 }, (_, i) => ({ x: 168 + i * 17, y: 170 - i * 6.4, left: i % 2 === 0 }));

export function StepsArt() {
  const glow = useBreathe(useLoop(3200), 0.4, 1);
  const prints = useBreathe(useLoop(1600), 0.55, 1);
  return (
    <>
      <Layer>
        <Defs>
          <LinearGradient id="stepsSky" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#163d5c" />
            <Stop offset="1" stopColor="#3a2f8f" />
          </LinearGradient>
          <LinearGradient id="stepsSun" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#ffd9b0" />
            <Stop offset="1" stopColor="#f2889a" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="180" fill="url(#stepsSky)" />
        <Circle cx="296" cy="100" r="30" fill="url(#stepsSun)" />
      </Layer>
      <Layer style={glow}>
        <Circle cx="296" cy="100" r="48" fill="#ffd9b0" opacity={0.12} />
        <Circle cx="296" cy="100" r="64" fill="#ffd9b0" opacity={0.06} />
      </Layer>
      <Layer>
        <Path d="M0 124 C 80 100, 160 118, 232 106 S 330 92, 360 102 L360 180 L0 180Z" fill="#22407a" />
        <Path d="M0 148 C 90 130, 200 150, 268 136 S 338 126, 360 132 L360 180 L0 180Z" fill={ART_BG.steps} />
      </Layer>
      <Layer style={prints}>
        {PRINTS.map((p, i) => (
          <Ellipse
            key={i}
            cx={p.x + (p.left ? -4 : 4)}
            cy={p.y + (p.left ? 2 : -2)}
            rx={3}
            ry={4.8}
            fill="#8ff0d8"
            opacity={0.45 + i * 0.07}
            transform={`rotate(60 ${p.x} ${p.y})`}
          />
        ))}
      </Layer>
    </>
  );
}

// A warm bowl with steam rising.
export function FoodArt() {
  const steam = useRise(useLoop(2800, false), 14);
  return (
    <>
      <Layer>
        <Defs>
          <LinearGradient id="foodSky" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#47205a" />
            <Stop offset="1" stopColor="#8a3a6e" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="180" fill="url(#foodSky)" />
        <Circle cx="290" cy="120" r="70" fill="#ffbf94" opacity={0.07} />
      </Layer>
      <Layer style={steam}>
        {[262, 290, 318].map((x, i) => (
          <Path
            key={x}
            d={`M${x} ${84 - i * 4} c-9 -10 9 -18 0 -28 c-9 -10 9 -18 0 -28`}
            stroke="#ffe0cc"
            strokeOpacity={0.6}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />
        ))}
      </Layer>
      <Layer>
        <Defs>
          <LinearGradient id="bowl" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#ffbf94" />
            <Stop offset="1" stopColor="#e0607e" />
          </LinearGradient>
        </Defs>
        <Ellipse cx="290" cy="104" rx="58" ry="10" fill="#f6a57f" />
        <Path d="M232 104 h116 a58 58 0 0 1 -116 0z" fill="url(#bowl)" />
        <Rect x="270" y="160" width="40" height="8" rx="4" fill="#c84f72" />
      </Layer>
    </>
  );
}

// The night sky: a crescent moon and twinkling stars.
const STARS: [number, number, number][] = [
  [18, 22, 1.2], [42, 70, 0.9], [70, 30, 1.4], [120, 16, 0.8], [150, 64, 1.1], [205, 26, 0.9], [232, 88, 1.3],
  [260, 40, 0.8], [300, 18, 1.2], [96, 96, 0.8], [182, 108, 1], [330, 76, 0.9], [12, 120, 1], [280, 128, 0.8],
];

export function SleepArt() {
  const a = useBreathe(useLoop(2400), 0.25, 0.9);
  const b = useBreathe(useLoop(3400), 0.9, 0.25);
  const moon = useFloat(useLoop(4200), 3);
  return (
    <>
      <Layer>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#2b2a7a" />
            <Stop offset="1" stopColor="#4a3aa8" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="180" fill="url(#sky)" />
      </Layer>
      <Layer style={a}>
        {STARS.filter((_, i) => i % 2 === 0).map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r} fill="#fff" />
        ))}
      </Layer>
      <Layer style={b}>
        {STARS.filter((_, i) => i % 2 === 1).map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r} fill="#fff" />
        ))}
      </Layer>
      <Layer style={moon}>
        <Defs>
          <LinearGradient id="moon" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#c4b5ff" />
            <Stop offset="1" stopColor="#7c5cf0" />
          </LinearGradient>
          <Mask id="crescent">
            <Rect x="0" y="0" width="360" height="180" fill="#fff" />
            <Circle cx="262" cy="58" r="44" fill="#000" />
          </Mask>
        </Defs>
        <Circle cx="290" cy="82" r="50" fill="url(#moon)" mask="url(#crescent)" />
        <Path d="M318 22 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" fill="#d9ceff" opacity={0.9} />
      </Layer>
    </>
  );
}

// A big drop floating over waves, with bubbles drifting up.
const BUBBLES: [number, number, number][] = [
  [214, 60, 4], [232, 40, 2.5], [338, 54, 3], [350, 84, 2], [200, 98, 2],
];

export function WaterArt() {
  const drop = useFloat(useLoop(3000), 4);
  const bubbles = useRise(useLoop(3600, false), 22);
  return (
    <>
      <Layer>
        <Defs>
          <LinearGradient id="waterSky" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#173a7c" />
            <Stop offset="1" stopColor="#35308f" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="180" fill="url(#waterSky)" />
        <Path d="M0 140 C 40 128, 80 152, 120 140 S 200 128, 240 140 S 320 152, 360 140 L360 180 L0 180Z" fill="#2a58b0" opacity={0.45} />
        <Path d="M0 156 C 40 146, 80 166, 120 156 S 200 146, 240 156 S 320 166, 360 156 L360 180 L0 180Z" fill="#1d4596" opacity={0.7} />
      </Layer>
      <Layer style={bubbles}>
        {BUBBLES.map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r} fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={1.2} />
        ))}
      </Layer>
      <Layer style={drop}>
        <Defs>
          <LinearGradient id="drop" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#c8ecff" />
            <Stop offset="1" stopColor="#5b8cf0" />
          </LinearGradient>
        </Defs>
        <Path d="M286 18 C 286 18, 246 70, 246 98 a40 40 0 0 0 80 0 C 326 70, 286 18, 286 18Z" fill="url(#drop)" />
        <Ellipse cx="270" cy="92" rx="7" ry="13" fill="#ffffff" opacity={0.45} transform="rotate(20 270 92)" />
      </Layer>
    </>
  );
}

// Still scenes for the tiles that carry their own chart (rings, bars, mood
// faces): the picture stays quiet and low so the numbers read first, and they
// don't move, so Today never has more than four gentle animations at once.

export function ActivityArt() {
  return (
    <Layer>
      <Defs>
        <LinearGradient id="actSky" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1c1a4a" />
          <Stop offset="1" stopColor="#3b2a7c" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="360" height="180" fill="url(#actSky)" />
      <Circle cx="296" cy="90" r="88" fill="#7c5cf0" opacity={0.16} />
      <Circle cx="296" cy="90" r="60" fill="#9d90ff" opacity={0.1} />
      {[[30, 24, 1], [90, 150, 0.8], [150, 30, 1.1], [200, 140, 0.8], [228, 22, 0.9], [60, 92, 0.7]].map(([x, y, r], i) => (
        <Circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.5} />
      ))}
    </Layer>
  );
}

export function ExerciseArt() {
  return (
    <Layer>
      <Defs>
        <LinearGradient id="exSky" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4a1838" />
          <Stop offset="1" stopColor="#8a2f55" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="360" height="180" fill="url(#exSky)" />
      <Path d="M200 40 H250 l8 -16 9 32 9 -40 9 36 7 -12 H360" stroke="#ffb3c4" strokeOpacity={0.3} strokeWidth={3} strokeLinejoin="round" fill="none" />
      <Path d="M300 30 C 330 70, 350 92, 340 132 a42 42 0 0 1 -84 0 C 252 104, 276 92, 282 62 C 292 82, 300 84, 300 30Z" fill="#ff9a8a" opacity={0.14} />
    </Layer>
  );
}

export function WeightArt() {
  return (
    <Layer>
      <Defs>
        <LinearGradient id="wtSky" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#123a4a" />
          <Stop offset="1" stopColor="#2d3b7c" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="360" height="180" fill="url(#wtSky)" />
      <Path d="M170 180 L250 92 L300 140 L340 108 L360 124 L360 180Z" fill="#24507a" opacity={0.75} />
      <Path d="M200 180 L290 70 L360 160 L360 180Z" fill="#1a3a63" />
      <Path d="M214 172 C 236 150, 250 140, 262 118 S 280 90, 290 74" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" fill="none" />
      <Path d="M290 70 V40" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" />
      <Path d="M291 41 L314 48 L291 55Z" fill="#f6a57f" />
    </Layer>
  );
}

export function MoodArt() {
  return (
    <Layer>
      <Defs>
        <LinearGradient id="moodSky" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#33276e" />
          <Stop offset="1" stopColor="#8a4a7e" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="360" height="180" fill="url(#moodSky)" />
      <Circle cx="330" cy="170" r="70" fill="#ffd9b0" opacity={0.1} />
      <Circle cx="330" cy="170" r="40" fill="#ffd9b0" opacity={0.12} />
      <Ellipse cx="250" cy="22" rx="44" ry="10" fill="#ffffff" opacity={0.08} />
      <Ellipse cx="80" cy="30" rx="56" ry="12" fill="#ffffff" opacity={0.06} />
    </Layer>
  );
}
