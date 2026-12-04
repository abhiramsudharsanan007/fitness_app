// The undo bar: slides up above the tab bar after a delete and leaves after a
// few seconds. Screen readers hear the message.
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Txt } from "./Text";
import { RADIUS, SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { dismissUndo, runUndo, UNDO_MS, useUndo } from "@/lib/undo";

export function UndoToast() {
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  const { message, id } = useUndo();

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(dismissUndo, UNDO_MS);
    return () => clearTimeout(t);
  }, [message, id]);

  if (!message) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: isWide ? 24 : 96 + Math.max(insets.bottom, 10) }]}>
      <Animated.View key={id} entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(180)} style={styles.bar} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <Txt variant="body" color="#ffffff" style={{ flex: 1 }}>
          {message}
        </Txt>
        <Pressable onPress={runUndo} accessibilityRole="button" accessibilityLabel="Undo" hitSlop={8} style={({ pressed }) => [styles.undo, pressed && { opacity: 0.7 }]}>
          <Txt variant="bodyStrong" color="#c9c1ff">
            Undo
          </Txt>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  undo: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.pill },
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: SPACE.md },
  bar: { flexDirection: "row", alignItems: "center", gap: SPACE.sm, borderRadius: RADIUS.pill, paddingLeft: SPACE.lg, paddingRight: 6, paddingVertical: 6, backgroundColor: "#1f1d33", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", minWidth: 260, maxWidth: 480, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
});
