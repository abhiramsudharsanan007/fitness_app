import { Ionicons } from "@/components/ui/Icon";
import { ComponentProps, forwardRef, useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, TextInputProps, View } from "react-native";

import { font, RADIUS, TYPE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { inputText } from "@/lib/input-text";
import { Txt } from "./Text";

export interface FieldProps extends TextInputProps {
  label?: string;
  unit?: string;
  hint?: string;
  error?: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
  /** Pill-shaped search style. */
  pill?: boolean;
  large?: boolean;
}

export const Field = forwardRef<TextInput, FieldProps>(function Field({ label, unit, hint, error, icon, pill, large, style, onFocus, onBlur, secureTextEntry, ...rest }, ref) {
  const { c, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  // Password fields get a show/hide button, so people can check what they typed.
  const [reveal, setReveal] = useState(false);
  const hidden = !!secureTextEntry && !reveal;
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Txt variant="captionStrong" tone="muted">
          {label}
        </Txt>
      ) : null}
      <View
        style={[
          styles.box,
          {
            backgroundColor: c.surface,
            borderColor: error ? c.danger : focused ? c.primaryFocus : c.hairline,
            // On phones the box keeps its size when focused: resizing a native
            // text box as the keyboard opens can leave it blank.
            borderWidth: Platform.OS !== "web" ? 1.5 : focused || error ? 2 : 1,
            borderRadius: pill ? RADIUS.pill : RADIUS.md,
            minHeight: large ? 64 : 48,
            paddingHorizontal: pill ? 18 : Platform.OS !== "web" ? 13.5 : focused || error ? 13 : 14,
          },
        ]}
      >
        {icon ? <Ionicons name={icon} size={17} color={c.inkSubtle} /> : null}
        <View style={styles.inputSlot}>
        <TextInput
          ref={ref}
          // Screen readers announce the field by its visible label.
          accessibilityLabel={label}
          placeholderTextColor={c.inkSubtle}
          cursorColor={c.primary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={inputText(
            large ? { ...TYPE.title, ...font(600) } : TYPE.body,
            // The slot owns the flex width, so the input itself always has
            // room to paint text, even beside a unit or password toggle.
            { color: c.ink, width: "100%", minWidth: 0, paddingVertical: 10 },
            Platform.OS === "web" && ({ outlineStyle: "none", caretColor: c.ink, WebkitTextFillColor: "currentcolor", colorScheme: scheme } as object),
            style,
          )}
          secureTextEntry={hidden}
          {...rest}
        />
        </View>
        {secureTextEntry ? (
          <Pressable
            onPress={() => setReveal((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={reveal ? "Hide password" : "Show password"}
            hitSlop={10}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <Ionicons name={reveal ? "eye-off-outline" : "eye-outline"} size={20} color={c.inkSubtle} />
          </Pressable>
        ) : null}
        {unit ? (
          <Txt variant={large ? "lead" : "body"} tone="subtle" style={{ flexShrink: 0 }}>
            {unit}
          </Txt>
        ) : null}
      </View>
      {error ? (
        <Txt variant="caption" tone="danger">
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="caption" tone="subtle">
          {hint}
        </Txt>
      ) : null}
    </View>
  );
});

/** Pill chips; selection shows as a 2px blue ring. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  scroll,
  fill,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  scroll?: boolean;
  /** Equal-width chips on one line, for a few short options. */
  fill?: boolean;
}) {
  const { c } = useTheme();
  // A few options: one track with a raised thumb on the chosen one (like a
  // native segmented control). Many options: separate chips that wrap or scroll.
  const track = fill || (!scroll && options.length <= 4);
  return (
    <View
      style={[
        styles.chips,
        (scroll || track) && { flexWrap: "nowrap" },
        track && {
          gap: 2,
          padding: 3,
          borderRadius: RADIUS.pill,
          backgroundColor: c.chip,
          alignSelf: fill ? "stretch" : "flex-start",
          // Large phone font sizes: the track stays inside its card and the chips share the room.
          maxWidth: "100%",
        },
      ]}
      accessibilityRole="tablist"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: active }}
          aria-selected={active}
            style={({ pressed }) => [
              styles.chip,
              {
                // On a track the chosen one is a raised thumb; loose chips sit on cards
                // the thumb colour can match (white on white), so they take the link colour instead.
                backgroundColor: active ? (track ? c.thumb : c.primary) : track ? "transparent" : c.chip,
                borderWidth: 0,
                paddingHorizontal: fill ? 6 : 16,
              },
              fill && { flex: 1, alignItems: "center" },
              // Phones with a large font size: chips share the track and their text shrinks to fit.
              track && Platform.OS !== "web" && { flexShrink: 1, alignItems: "center" },
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            <Txt variant="captionStrong" color={active ? (track ? c.ink : c.onPrimary) : c.inkMuted} {...(Platform.OS !== "web" && { numberOfLines: 1, adjustsFontSizeToFit: true, maxFontSizeMultiplier: 1.4 })}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** − value + control for small whole numbers. */
export function Stepper({ value, onChange, step = 1, min = 0, label }: { value: number; onChange: (v: number) => void; step?: number; min?: number; label: string }) {
  const { c } = useTheme();
  const btn = (icon: "remove" | "add", delta: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${icon === "add" ? "Increase" : "Decrease"} ${label}`}
      onPress={() => onChange(Math.max(min, +(value + delta).toFixed(2)))}
      hitSlop={6}
      style={({ pressed }) => [styles.stepBtn, { backgroundColor: c.chip }, pressed && { transform: [{ scale: 0.9 }] }]}
    >
      <Ionicons name={icon} size={16} color={c.ink} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn("remove", -step)}
      {btn("add", step)}
    </View>
  );
}

const styles = StyleSheet.create({
  inputSlot: { flex: 1, minWidth: 0 },
  box: { flexDirection: "row", alignItems: "center", gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderRadius: RADIUS.pill,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: "center",
  },
  stepper: { flexDirection: "row", gap: 8 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
