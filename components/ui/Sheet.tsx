import { Ionicons } from "@/components/ui/Icon";
import { ComponentProps, ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RADIUS, SPACE } from "@/constants/theme";
import { KEYBOARD_BEHAVIOR } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { Button, IconButton } from "./Button";
import { Txt } from "./Text";

/** Bottom sheet on phones, centred dialog on wide screens. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType={isWide ? "fade" : "slide"} onRequestClose={onClose}>
      <KeyboardAvoidingView
        // Both phones: the Android app draws edge to edge, so without this the
        // keyboard covers the field being typed into.
        behavior={KEYBOARD_BEHAVIOR}
        style={[styles.backdrop, isWide && { justifyContent: "center", alignItems: "center" }]}
      >
        {/* Tapping outside closes the sheet. Hidden from screen readers and the Tab key: the sheet has its own close button. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" tabIndex={-1} aria-hidden />
        <View
          accessibilityViewIsModal
          style={[
            styles.panel,
            { backgroundColor: c.surface, borderColor: c.hairline, borderWidth: 1 },
            isWide
              ? { width: 480, maxHeight: "85%", borderRadius: RADIUS.xl }
              : { borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, maxHeight: "92%", paddingBottom: insets.bottom },
          ]}
        >
          {!isWide && <View style={[styles.grabber, { backgroundColor: c.inkSubtle }]} />}
          <View style={styles.head}>
            <Txt variant="tagline" style={{ flex: 1 }} accessibilityRole="header">
              {title}
            </Txt>
            <IconButton icon="close" label="Close" onPress={onClose} size={32} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** What an empty area says: what goes here and how to add it. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  body: string;
  action?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={28} color={c.inkSubtle} />
      <Txt variant="bodyStrong" center>
        {title}
      </Txt>
      <Txt variant="caption" tone="muted" center style={{ maxWidth: 320 }}>
        {body}
      </Txt>
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  panel: { width: "100%", overflow: "hidden" },
  grabber: { width: 36, height: 5, borderRadius: 3, alignSelf: "center", marginTop: 8, opacity: 0.4 },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACE.lg, paddingTop: SPACE.md, paddingBottom: SPACE.xs },
  body: { paddingHorizontal: SPACE.lg, paddingBottom: SPACE.lg, gap: SPACE.md },
  footer: { paddingHorizontal: SPACE.lg, paddingBottom: SPACE.lg, paddingTop: SPACE.xs, gap: 10 },
  empty: { alignItems: "center", gap: 6, paddingVertical: SPACE.xl, paddingHorizontal: SPACE.md },
});

/** "Delete this?" with a confirm and a cancel button. */
export function ConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  destructive,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button label={confirmLabel} full size="lg" destructive={destructive} onPress={onConfirm} />
          <Button label="Cancel" variant="plain" full onPress={onClose} />
        </>
      }
    >
      {body ? (
        <Txt variant="body" tone="muted">
          {body}
        </Txt>
      ) : null}
    </Sheet>
  );
}
