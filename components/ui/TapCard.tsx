// A card you can tap to open more detail. It sinks a little under the finger
// with a spring, like the tiles in Samsung Health, and gives a light haptic tick
// on phones.
import * as Haptics from "expo-haptics";
import { ReactNode } from "react";
import { Platform, Pressable, StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";

import { Card } from "./Layout";

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

export function TapCard({
  children,
  onPress,
  label,
  style,
}: {
  children: ReactNode;
  onPress: () => void;
  /** What a screen reader announces, e.g. "Sleep details". */
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const to = (v: number) => {
    scale.value = reduceMotion ? 1 : withSpring(v, SPRING);
  };

  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== "web") void Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [{ flexGrow: 1 }, Platform.OS === "web" && ({ cursor: "pointer" } as object), hovered && { opacity: 0.96 }]}
    >
      <Animated.View style={[{ flexGrow: 1 }, animated]}>
        <Card style={[{ flexGrow: 1 }, style]}>{children}</Card>
      </Animated.View>
    </Pressable>
  );
}
