// The moment all three rings close: confetti in the ring colours falls over
// the screen once a day, with a success buzz on phones. Reduced motion shows
// the message without the confetti.
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { Txt } from "@/components/ui";
import { RADIUS, RING } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { dayRings, ringsClosed } from "@/lib/analytics";
import { todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";

const COLORS = [RING.exercise, RING.move, RING.fuel, "#ffc9a0", "#ffffff"];
const PIECES = 36;

function Piece({ i, width, height }: { i: number; width: number; height: number }) {
  // Spread pieces across the screen with a little randomness, seeded by index.
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  const x = r(1) * width;
  const drift = (r(2) - 0.5) * 120;
  const delay = r(3) * 500;
  const duration = 1800 + r(4) * 1200;
  const spin = (r(5) - 0.5) * 720;
  const size = 7 + r(6) * 7;
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(delay, withTiming(1, { duration, easing: Easing.in(Easing.quad) }));
  }, [y, delay, duration]);
  const style = useAnimatedStyle(() => ({
    opacity: y.value < 0.85 ? 1 : (1 - y.value) / 0.15,
    transform: [{ translateX: x + drift * y.value }, { translateY: -30 + y.value * (height + 60) }, { rotate: `${spin * y.value}deg` }],
  }));
  return <Animated.View style={[styles.piece, { width: size, height: size * (i % 3 === 0 ? 1 : 0.45), backgroundColor: COLORS[i % COLORS.length] }, style]} />;
}

export function Celebration() {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const today = todayKey();
  const closed = useStore((s) => ringsClosed(dayRings(today, s)) === 3);
  const celebratedOn = useStore((s) => s.settings.celebratedOn);
  const setSettings = useStore((s) => s.setSettings);
  const [showing, setShowing] = useState(false);

  useEffect(() => {
    if (!closed || celebratedOn === today) return;
    setSettings({ celebratedOn: today });
    setShowing(true);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const t = setTimeout(() => setShowing(false), 3600);
    return () => clearTimeout(t);
  }, [closed, celebratedOn, today, setSettings]);

  const pieces = useMemo(() => Array.from({ length: PIECES }, (_, i) => i), []);
  if (!showing) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityLiveRegion="polite">
      {!reduced && pieces.map((i) => <Piece key={i} i={i} width={width} height={height} />)}
      <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(300)} style={[styles.toast, { backgroundColor: c.frosted, borderColor: c.hairline }]}>
        <Txt variant="bodyStrong">All three rings closed 🎉</Txt>
        <Txt variant="caption" tone="muted">
          A perfect day. Come back tomorrow to keep it going.
        </Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: "absolute", top: 0, left: 0, borderRadius: 2 },
  toast: { position: "absolute", top: 70, alignSelf: "center", borderRadius: RADIUS.lg, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 12, alignItems: "center", gap: 2 },
});
