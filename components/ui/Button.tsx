import { Ionicons } from "@/components/ui/Icon";
import { ComponentProps } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

import { font, RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { GradientFill } from "./GradientFill";
import { Txt } from "./Text";

type IconName = ComponentProps<typeof Ionicons>["name"];

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  /**
   * primary   – brand-gradient pill, the main action (solid red when destructive)
   * secondary – soft chip pill
   * utility   – compact dark rectangle
   * pearl     – quiet near-white capsule
   * plain     – blue text only
   */
  variant?: "primary" | "secondary" | "utility" | "pearl" | "plain";
  size?: "md" | "lg" | "sm";
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  full?: boolean;
  onTile?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  loading,
  disabled,
  destructive,
  full,
  onTile,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const { c } = useTheme();
  const inactive = disabled || loading;

  const blue = onTile ? c.primaryOnTile : c.primary;
  const accent = destructive ? c.danger : blue;
  const gradient = variant === "primary" && !destructive;
  const box: ViewStyle = {
    primary: gradient
      ? { borderRadius: RADIUS.pill, overflow: "hidden" as const }
      : { backgroundColor: accent, borderRadius: RADIUS.pill },
    secondary: { backgroundColor: c.chip, borderRadius: RADIUS.pill },
    utility: { backgroundColor: c.ink, borderRadius: RADIUS.sm },
    pearl: {
      backgroundColor: c.surfacePearl,
      borderWidth: 1,
      borderColor: c.hairline,
      borderRadius: RADIUS.md,
    },
    plain: {},
  }[variant];
  const fg = {
    primary: gradient ? "#ffffff" : c.onPrimary,
    secondary: destructive ? c.danger : c.ink,
    utility: c.canvas,
    pearl: c.ink,
    plain: accent,
  }[variant];

  const pad = {
    sm: { paddingVertical: 7, paddingHorizontal: 14, minHeight: 34 },
    md: { paddingVertical: 11, paddingHorizontal: 22, minHeight: 44 },
    lg: { paddingVertical: 14, paddingHorizontal: 28, minHeight: 52 },
  }[size];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({
        pressed,
        focused,
      }: {
        pressed: boolean;
        focused?: boolean;
      }) => [
        styles.base,
        variant !== "plain" && pad,
        variant === "plain" && { minHeight: 44, paddingHorizontal: 4 },
        box,
        full && { alignSelf: "stretch" },
        // The system-wide press micro-interaction.
        pressed && { transform: [{ scale: 0.95 }] },
        focused &&
          Platform.OS === "web" && {
            outlineColor: c.primaryFocus,
            outlineWidth: 2,
            outlineStyle: "solid",
            outlineOffset: 2,
          },
        inactive && { opacity: 0.4 },
        style,
      ]}
    >
      {gradient && <GradientFill />}
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <View style={styles.row}>
          {icon && (
            <Ionicons name={icon} size={size === "sm" ? 15 : 18} color={fg} />
          )}
          <Txt
            variant={size === "sm" ? "captionStrong" : "bodyStrong"}
            color={fg}
            style={[
              variant === "utility" && font(400),
              size === "lg" && { fontSize: 18 },
              variant === "plain" && font(400),
            ]}
            numberOfLines={1}
          >
            {label}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** 44×44 circular control. */
export function IconButton({
  icon,
  onPress,
  label,
  tone = "chip",
  size = 44,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  tone?: "chip" | "primary" | "plain";
  size?: number;
}) {
  const { c } = useTheme();
  const bg =
    tone === "chip" ? c.chip : tone === "primary" ? c.primary : "transparent";
  const fg =
    tone === "primary" ? c.onPrimary : tone === "plain" ? c.primary : c.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      // Small icons still get a 44 pt touch area.
      hitSlop={Math.max(6, (44 - size) / 2)}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
        },
        pressed && { transform: [{ scale: 0.92 }] },
      ]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.45)} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
});
