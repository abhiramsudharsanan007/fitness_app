// Small building blocks that screens kept re-creating by hand: a row, a
// result banner, a tinted icon, a status pill and numbered steps.
import { Children, ComponentProps, isValidElement, ReactNode } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "./Icon";
import { Txt } from "./Text";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Children side by side. Wraps onto the next line when asked. */
export function Row({
  children,
  gap = SPACE.xs,
  align = "center",
  justify,
  wrap,
  style,
}: {
  children: ReactNode;
  gap?: number;
  align?: ViewStyle["alignItems"];
  justify?: ViewStyle["justifyContent"];
  wrap?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[{ flexDirection: "row", alignItems: align, justifyContent: justify, gap }, wrap && { flexWrap: "wrap" }, style]}>{children}</View>;
}

/**
 * The result of something the user just did ("Added to lunch", "Backup
 * saved") or a problem with it. Read out by screen readers when it appears.
 */
export function Notice({
  tone = "success",
  children,
  action,
  lines,
}: {
  tone?: "success" | "danger" | "info";
  children: ReactNode;
  /** e.g. an Undo button */
  action?: ReactNode;
  /** Cut the text to this many lines. */
  lines?: number;
}) {
  const { c } = useTheme();
  const icon: IconName = tone === "success" ? "checkmark-circle" : tone === "danger" ? "alert-circle" : "information-circle";
  const color = tone === "success" ? c.success : tone === "danger" ? c.danger : c.primary;
  return (
    <View style={[styles.notice, { backgroundColor: c.raised }]} accessibilityLiveRegion="polite" accessibilityRole={tone === "danger" ? "alert" : undefined}>
      <Ionicons name={icon} size={18} color={color} />
      <Txt variant="caption" style={{ flex: 1 }} numberOfLines={lines}>
        {children}
      </Txt>
      {action}
    </View>
  );
}

/** An icon on a soft background: tinted with its colour, or on the page colour. */
export function IconBadge({
  icon,
  color,
  size = 36,
  shape = "circle",
  tinted = false,
}: {
  icon: IconName;
  color: string;
  size?: number;
  shape?: "circle" | "square";
  /** Background in the icon's own colour (otherwise the page colour). */
  tinted?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: shape === "circle" ? size / 2 : Math.round(size * 0.27),
        backgroundColor: tinted ? `${color}22` : c.canvas,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={color} />
    </View>
  );
}

/** A small outlined label with a dot, for states like "Active" or "Imported". */
export function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Txt variant="footnote" color={color}>
        {label}
      </Txt>
    </View>
  );
}

/** A coloured dot, as used in chart legends. */
export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** A vertical list with a hairline between items (none above the first). */
export function Divided({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View>
      {items.map((child, i) => (
        <View key={child.key ?? i} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Numbered how-to steps. */
export function StepList({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((t, i) => (
        <Row key={i} gap={10} align="flex-start">
          <Txt variant="captionStrong" tone="muted" num style={{ width: 16 }}>
            {i + 1}.
          </Txt>
          <Txt variant="caption" style={{ flex: 1 }}>
            {t}
          </Txt>
        </Row>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: RADIUS.md, minHeight: 40 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
