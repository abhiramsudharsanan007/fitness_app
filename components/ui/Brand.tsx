// The Zenith logo and wordmark. The mark is the app icon itself (drawn by
// scripts/make-icons.js; keep the two in step): two rising chevrons, the sun
// at their highest point (the zenith) and an orbit ring around them (360),
// on the app's dusk gradient.
import { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { APP_NAME, TAGLINE } from "@/constants/brand";
import { Txt } from "./Text";

export function BrandMark({ size = 36 }: { size?: number }) {
  // Several marks can be on screen at once (sidebar, sheets): keep gradient ids unique.
  const id = useId().replace(/:/g, "");
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 1024 1024">
        <Defs>
          <LinearGradient id={`d${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#232063" />
            <Stop offset="0.55" stopColor="#4b3392" />
            <Stop offset="1" stopColor="#b8648c" />
          </LinearGradient>
          <RadialGradient id={`g${id}`} cx="0.5" cy="0.27" r="0.42">
            <Stop offset="0" stopColor="#ffd6b8" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#ffd6b8" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="1024" height="1024" rx="232" fill={`url(#d${id})`} />
        <Rect width="1024" height="1024" rx="232" fill={`url(#g${id})`} />
        <Path d="M624.4 281.8 A300 300 0 1 1 399.6 281.8" fill="none" stroke="#ffffff" strokeOpacity={0.38} strokeWidth={52} strokeLinecap="round" />
        <Path d="M352 724 L512 560 L672 724" fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={84} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M352 584 L512 420 L672 584" fill="none" stroke="#ffffff" strokeWidth={92} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="512" cy="260" r="62" fill="#ffc9a0" />
      </Svg>
    </View>
  );
}

export function Brand({ size = "md", tagline = true }: { size?: "md" | "lg"; tagline?: boolean }) {
  const lg = size === "lg";
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", gap: lg ? 14 : 10 }}
      accessibilityRole="header"
      accessibilityLabel={`${APP_NAME}. ${TAGLINE}`}
    >
      <BrandMark size={lg ? 52 : 36} />
      <View>
        <Txt variant={lg ? "title" : "tagline"} style={{ lineHeight: lg ? 32 : 24 }}>
          {APP_NAME}
        </Txt>
        {tagline && (
          <Txt variant="footnote" tone="muted" style={{ marginTop: lg ? 2 : 0 }}>
            {TAGLINE}
          </Txt>
        )}
      </View>
    </View>
  );
}
