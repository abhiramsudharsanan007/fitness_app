// The brand gradient as a background layer. Put it first inside a view that
// has a border radius and overflow: "hidden"; content goes on top.
import { useId, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { GRADIENT, SKY } from "@/constants/theme";

/** "sun" for actions (dark text on top), "sky" for summary cards (white text on top). */
export function GradientFill({ tone = "sun" }: { tone?: "sun" | "sky" }) {
  const colors = tone === "sky" ? SKY : GRADIENT;
  const id = `brand${useId().replace(/:/g, "")}`;
  // Sized in pixels from the real layout: on Android a "100%" SVG keeps the
  // size it first had, so a button that grows (spinner → label) was cut off.
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w !== size.w || h !== size.h) setSize({ w, h });
      }}
    >
      <Svg
        width={size.w || "100%"}
        height={size.h || "100%"}
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width={size.w || "100%"}
          height={size.h || "100%"}
          fill={`url(#${id})`}
        />
      </Svg>
    </View>
  );
}
