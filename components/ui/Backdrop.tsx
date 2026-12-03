// The page background: one quiet vertical gradient behind everything.
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useTheme } from "@/hooks/use-theme";

export function Backdrop() {
  const { c } = useTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="dusk" x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={c.bgTop} />
            <Stop offset="0.55" stopColor={c.canvas} />
            <Stop offset="1" stopColor={c.bgBottom} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#dusk)" />
      </Svg>
    </View>
  );
}
