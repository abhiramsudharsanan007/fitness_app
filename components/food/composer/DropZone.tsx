// The dashed "tap here" area used by the photo and scan steps.
import { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { IconName, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export function DropZone({
  icon,
  title,
  body,
  label,
  onPress,
  children,
}: {
  icon: IconName;
  title: string;
  body: string;
  /** Screen-reader label for the whole area. */
  label: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.drop,
        { borderColor: c.hairline, backgroundColor: c.raised },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: c.surface }]}>
        <Ionicons name={icon} size={26} color={c.primary} />
      </View>
      <Txt variant="bodyStrong">{title}</Txt>
      <Txt variant="caption" tone="muted" center style={{ maxWidth: 320 }}>
        {body}
      </Txt>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drop: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    alignItems: "center",
    gap: 8,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
});
