// The night sky on the Sleep tile: a soft gradient, a crescent moon and a few
// stars. Drawn in SVG so it stays sharp at any size.
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Mask, Path, Rect, Stop } from "react-native-svg";

const STARS: [number, number, number][] = [
  [18, 22, 1.2], [42, 70, 0.9], [70, 30, 1.4], [120, 16, 0.8], [150, 64, 1.1], [205, 26, 0.9], [232, 88, 1.3],
  [260, 40, 0.8], [300, 18, 1.2], [96, 96, 0.8], [182, 108, 1], [330, 76, 0.9], [12, 120, 1], [280, 128, 0.8],
];

export function SleepArt() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 180" preserveAspectRatio="xMaxYMid slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#2b2a7a" />
            <Stop offset="1" stopColor="#4a3aa8" />
          </LinearGradient>
          <LinearGradient id="moon" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#c4b5ff" />
            <Stop offset="1" stopColor="#7c5cf0" />
          </LinearGradient>
          <Mask id="crescent">
            <Rect x="0" y="0" width="360" height="180" fill="#fff" />
            <Circle cx="262" cy="58" r="44" fill="#000" />
          </Mask>
        </Defs>
        <Rect x="0" y="0" width="360" height="180" fill="url(#sky)" />
        {STARS.map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.55} />
        ))}
        <Circle cx="290" cy="82" r="50" fill="url(#moon)" mask="url(#crescent)" />
        <Path d="M318 22 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" fill="#d9ceff" opacity={0.9} />
      </Svg>
    </View>
  );
}
