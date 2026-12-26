// The app's opening: the splash logo comes alive. The sun travels once round
// the orbit ring (the 360), lands on the peak, the chevrons lift with it, and
// the app fades in. It starts as the exact picture the phone's splash screen
// shows (assets/images/splash-icon.png, scripts/make-icons.js; keep the two in
// step), never blocks a tap, and is skipped with reduced motion.
import { ReactNode, useEffect, useState } from "react";
import { Platform, StyleSheet, useColorScheme } from "react-native";
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { SUN, PALETTES } from "@/constants/theme";

const TILE = 200; // the splash plugin's imageWidth
const MARK = 0.9; // the mark's size on the tile
const u = (TILE / 1024) * MARK; // one unit of the logo's 1024 grid
const ORBIT = 300 * u;
const SUN_R = 58 * u;
const MS = 1650;
/** How long the phone's own splash takes to fade, in ms. */
export const SPLASH_FADE = 200;
// The first screen still has to be drawn before that fade starts.
const WAIT = SPLASH_FADE + 250;

// Android 12 and later cut the splash picture to a shape: a circle, or Samsung's
// soft square. Start from the same one, so the logo doesn't change shape.
const cut = Platform.OS === "android" && Number(Platform.Version) >= 31;
const samsung = Platform.OS === "android" && /samsung/i.test(Platform.constants.Manufacturer ?? "");
const EDGE = cut ? 20 : 0; // 192 of the picture's 200 dp stay visible
const SHAPE = { x: EDGE, y: EDGE, width: 1024 - 2 * EDGE, height: 1024 - 2 * EDGE, rx: cut ? (samsung ? 390 : 512 - EDGE) : 232 };

function Layer({ children }: { children: ReactNode }) {
  return (
    <Svg width={TILE} height={TILE} viewBox="0 0 1024 1024">
      {children}
    </Svg>
  );
}
const grid = "translate(51.2 51.2) scale(0.9)";

export function Opening() {
  const reduce = useReducedMotion();
  const [done, setDone] = useState(false);
  const c = PALETTES[useColorScheme() === "dark" ? "dark" : "light"];
  const t = useSharedValue(0); // milliseconds into the opening
  useEffect(() => {
    // Nothing moves until the phone's own splash is out of the way.
    t.value = withDelay(WAIT, withTiming(MS, { duration: MS, easing: Easing.linear }, (end) => {
      if (end) runOnJS(setDone)(true);
    }));
  }, [t]);

  const orbit = useAnimatedStyle(() => {
    const x = interpolate(t.value, [0, 950], [0, 1], "clamp");
    const eased = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    return { transform: [{ rotate: `${eased * 360}deg` }] };
  });
  const sun = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(t.value, [880, 1020, 1200], [1, 1.35, 1], "clamp") }] }));
  const glow = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [860, 1020, 1350], [0, 0.9, 0.35], "clamp"),
    transform: [{ scale: interpolate(t.value, [860, 1200], [0.4, 1], "clamp") }],
  }));
  const upper = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(t.value, [860, 1020, 1200], [0, -7, 0], "clamp") }] }));
  const lower = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(t.value, [930, 1090, 1270], [0, -7, 0], "clamp") }] }));
  const tile = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(t.value, [1300, MS], [1, 1.25], "clamp") }] }));
  const all = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [1300, MS], [1, 0], "clamp") }));

  if (reduce || done) return null;
  return (
    <Animated.View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.all, { backgroundColor: c.canvas }, all]}>
      <Animated.View style={[{ width: TILE, height: TILE }, tile]}>
        <Layer>
          <Defs>
            <LinearGradient id="openSky" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#0e2a4c" />
              <Stop offset="0.55" stopColor="#1f5f8c" />
              <Stop offset="1" stopColor="#ff9f5a" />
            </LinearGradient>
            <RadialGradient id="openHaze" cx="0.5" cy="0.27" r="0.42">
              <Stop offset="0" stopColor="#ffd6b8" stopOpacity={0.45} />
              <Stop offset="1" stopColor="#ffd6b8" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect {...SHAPE} fill="url(#openSky)" />
          <Rect {...SHAPE} fill="url(#openHaze)" />
          <Path transform={grid} d="M624.4 281.8 A300 300 0 1 1 399.6 281.8" fill="none" stroke="#ffffff" strokeOpacity={0.38} strokeWidth={44} strokeLinecap="round" />
        </Layer>
        <Animated.View style={[StyleSheet.absoluteFill, lower]}>
          <Layer>
            <Path transform={grid} d="M352 724 L512 560 L672 724" fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={84} strokeLinecap="round" strokeLinejoin="round" />
          </Layer>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, upper]}>
          <Layer>
            <Defs>
              <LinearGradient id="openPeak" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#ffffff" />
                <Stop offset="1" stopColor="#dcebfa" />
              </LinearGradient>
            </Defs>
            <Path transform={grid} d="M352 584 L512 420 L672 584" fill="none" stroke="url(#openPeak)" strokeWidth={92} strokeLinecap="round" strokeLinejoin="round" />
          </Layer>
        </Animated.View>
        <Animated.View style={[styles.glow, glow]}>
          <Svg width={GLOW} height={GLOW}>
            <Defs>
              <RadialGradient id="openGlow" cx="0.5" cy="0.5" r="0.5">
                <Stop offset="0" stopColor="#ffe3a8" stopOpacity={0.9} />
                <Stop offset="1" stopColor="#ffc87a" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill="url(#openGlow)" />
          </Svg>
        </Animated.View>
        {/* A box centred on the ring; turning it carries the sun round. */}
        <Animated.View style={[styles.orbit, orbit]}>
          <Animated.View style={[styles.sun, sun]} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const GLOW = 96;
const RING_Y = TILE / 2 + 48 * u; // the ring's middle sits a little below the tile's
const styles = StyleSheet.create({
  all: { alignItems: "center", justifyContent: "center" },
  orbit: { position: "absolute", left: TILE / 2 - ORBIT - SUN_R, top: RING_Y - ORBIT - SUN_R, width: 2 * (ORBIT + SUN_R), height: 2 * (ORBIT + SUN_R), alignItems: "center" },
  sun: { width: SUN_R * 2, height: SUN_R * 2, borderRadius: SUN_R, backgroundColor: SUN },
  glow: { position: "absolute", left: TILE / 2 - GLOW / 2, top: RING_Y - ORBIT - GLOW / 2 },
});
