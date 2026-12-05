import Head from "expo-router/head";
import { IconButton } from "./Button";
import { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, ScrollViewProps, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { CONTENT_MAX, RADIUS, SPACE } from "@/constants/theme";
import { APP_NAME } from "@/constants/brand";
import { KEYBOARD_BEHAVIOR } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { Backdrop } from "./Backdrop";
import { useTabSpace } from "./TabSpace";
import { Txt } from "./Text";

/** Scrollable page on the parchment canvas, centred with a max width. */
export function Screen({
  title,
  subtitle,
  action,
  children,
  footer,
  scrollProps,
  onBack,
}: {
  title: string;
  /** Shows a back button before the title (for pages opened from a tab). */
  onBack?: () => void;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  /** Pinned below the scroll area (e.g. a sticky bar or composer). */
  footer?: ReactNode;
  scrollProps?: ScrollViewProps;
}) {
  const { c } = useTheme();
  const { gutter, isWide } = useLayout();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Backdrop />
      {/* Browser tab title on the web; ignored on phones. */}
      <Head>
        <title>{`${title} – ${APP_NAME}`}</title>
      </Head>
      {/* Phones: the page shrinks above the keyboard, so the field being typed into stays in view. */}
      <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + (isWide ? SPACE.xl : SPACE.md),
          paddingBottom: SPACE.xl + (footer ? 0 : tabSpace || insets.bottom),
          paddingHorizontal: gutter,
        }}
        {...scrollProps}
      >
        <View style={styles.column}>
          <View style={styles.header}>
            {onBack ? <IconButton icon="chevron-back" label="Back" size={40} onPress={onBack} /> : null}
            <View style={{ flex: 1 }}>
              {subtitle ? <Txt variant="captionStrong" tone="muted">{subtitle}</Txt> : null}
              <Txt variant={isWide ? "display" : "title"} accessibilityRole="header">
                {title}
              </Txt>
            </View>
            {/* Phones: the action (the avatar) lines up with the top of the header, not its last line. */}
            {action ? <View style={{ alignSelf: isWide ? "flex-end" : "flex-start" }}>{action}</View> : null}
          </View>
          {children}
        </View>
      </ScrollView>
      {footer}
      </KeyboardAvoidingView>
      {/* Content scrolling under the phone's status bar fades out instead of colliding with the clock. */}
      {insets.top > 0 ? <StatusScrim height={insets.top} color={c.canvas} /> : null}
    </View>
  );
}

/** Fades content that scrolls under the phone's status bar. */
export function StatusScrim({ height, color }: { height: number; color: string }) {
  const fade = 18;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: height + fade }}>
      <View style={{ height, backgroundColor: color, opacity: 0.94 }} />
      <Svg width="100%" height={fade} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.94} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={fade} fill="url(#scrim)" />
      </Svg>
    </View>
  );
}

/** White utility card with a hairline border. No shadow. */
export function Card({
  children,
  style,
  padded = true,
  tone = "surface",
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  /** "tile" is the dark feature surface used once per screen for emphasis. */
  tone?: "surface" | "tile" | "pearl";
}) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const bg = tone === "tile" ? c.tile : tone === "pearl" ? c.surfacePearl : c.surface;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: tone === "tile" ? RADIUS.xl : RADIUS.lg,
          borderWidth: tone === "tile" ? 0 : 1,
          borderColor: c.hairline,
          padding: padded ? (isWide ? 20 : 16) : 0,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Title row at the top of a card or section. */
export function SectionTitle({
  title,
  detail,
  action,
  onTile,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
  onTile?: boolean;
}) {
  return (
    <View style={styles.sectionTitle}>
      <View style={{ flex: 1 }}>
        <Txt variant="tagline" tone={onTile ? "onTile" : "ink"}>
          {title}
        </Txt>
        {detail ? (
          <Txt variant="caption" tone={onTile ? "onTileMuted" : "muted"} style={{ marginTop: 2 }}>
            {detail}
          </Txt>
        ) : null}
      </View>
      {action}
    </View>
  );
}

/** Responsive grid: one column on phones, `columns` on wide screens. */
export function Grid({ children, columns = 2, gap = SPACE.stack }: { children: ReactNode; columns?: number; gap?: number }) {
  const { isWide } = useLayout();
  if (!isWide || columns === 1) return <View style={{ gap }}>{children}</View>;
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>{children}</View>;
}

/** A grid cell; on wide screens takes 1/columns of the row (or `span` cells). */
export function Cell({ children, columns = 2, span = 1 }: { children: ReactNode; columns?: number; span?: number }) {
  const { isWide } = useLayout();
  if (!isWide) return <>{children}</>;
  // A basis a little under 1/columns leaves room for the gap, so exactly
  // `columns` cells share a row and the rest wrap.
  const basis = span >= columns ? "100%" : `${(100 * span) / columns - 4}%`;
  return <View style={{ flexBasis: basis as `${number}%`, flexGrow: 1 }}>{children}</View>;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.hairline, marginLeft: inset }} />;
}

export function Spacer({ size = SPACE.lg }: { size?: number }) {
  return <View style={{ height: size }} />;
}

/** Frosted bar pinned to the bottom of a screen (above the tab bar). */
export function StickyBar({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const { gutter } = useLayout();
  const tabSpace = useTabSpace();
  return (
    <View
      style={[
        styles.sticky,
        {
          backgroundColor: c.frosted,
          borderTopColor: c.hairline,
          paddingHorizontal: gutter,
          marginBottom: tabSpace,
        },
        Platform.OS === "web" && ({ backdropFilter: "saturate(180%) blur(20px)" } as ViewStyle),
      ]}
    >
      <View style={[styles.column, { flexDirection: "row", alignItems: "center", gap: 12 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "flex-end", gap: 12, marginBottom: SPACE.md },
  sectionTitle: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: SPACE.md },
  sticky: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 12 },
});
