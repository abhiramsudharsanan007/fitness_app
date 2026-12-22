// Pieces shared by the photo and barcode sides of the full-screen camera. The
// camera is dark in both themes, so these use white on black, not the palette.
import { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { IconName, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";

/** Round control on or under the picture. */
export function CamRound({ icon, text, label, on, size = 44, onPress }: { icon?: IconName; text?: string; label: string; on?: boolean; size?: number; onPress: () => void }) {
  const fg = on ? "#000" : "#fff";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: on ? "#fff" : "rgba(40,36,56,0.8)" },
        pressed && { transform: [{ scale: 0.92 }] },
      ]}
    >
      {icon ? <Ionicons name={icon} size={Math.round(size * 0.48)} color={fg} /> : <Txt variant="captionStrong" color={fg}>{text}</Txt>}
    </Pressable>
  );
}

export function CamButton({ label, icon, busy, onPress }: { label: string; icon: IconName; busy?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!busy, disabled: !!busy }}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
    >
      {busy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name={icon} size={18} color="#fff" />}
      <Txt variant="captionStrong" color="#fff" numberOfLines={1}>{label}</Txt>
    </Pressable>
  );
}

/** The picture area: what the camera sees, with rounded corners. */
export function Viewfinder({ children }: { children: ReactNode }) {
  return <View style={styles.finder}>{children}</View>;
}

/** Shown in place of the picture when there is no live camera. */
export function NoCamera({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <View style={[styles.finder, styles.none]}>
      <Ionicons name="videocam-off-outline" size={32} color="#cfcbe0" />
      <Txt variant="body" color="#fff" center style={{ maxWidth: 340 }} accessibilityLiveRegion="polite">{children}</Txt>
      {action}
    </View>
  );
}

/** One line of advice under the picture. */
export function CamHint({ children, warn }: { children: string; warn?: boolean }) {
  return (
    <Txt variant="caption" color={warn ? "#ffb4b0" : "#e4e1f0"} center accessibilityLiveRegion="polite" style={{ maxWidth: 460, alignSelf: "center" }}>
      {children}
    </Txt>
  );
}

export const camStyles = StyleSheet.create({
  side: { flex: 1, gap: SPACE.md },
  controls: { minHeight: 76, flexDirection: "row", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 10 },
  corner: { position: "absolute", top: 12, right: 12, gap: 10 },
  starting: { position: "absolute", left: 0, right: 0, top: "45%", alignItems: "center" },
  aim: { position: "absolute", left: "10%", right: "10%", top: "30%", bottom: "30%", borderWidth: 2, borderRadius: 16 },
});

const styles = StyleSheet.create({
  round: { alignItems: "center", justifyContent: "center" },
  button: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: RADIUS.pill, backgroundColor: "#2b2740" },
  finder: { flex: 1, minHeight: 180, borderRadius: RADIUS.xl, overflow: "hidden", backgroundColor: "#15121f" },
  none: { alignItems: "center", justifyContent: "center", gap: SPACE.md, padding: SPACE.lg },
});
