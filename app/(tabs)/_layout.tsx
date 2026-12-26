import { Ionicons } from "@/components/ui/Icon";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Tabs } from "expo-router";
import { ComponentProps, useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccountSheet, Avatar, CREDIT } from "@/components/account/AccountSheet";
import { QuickAddSheet } from "@/components/health/QuickAddSheet";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { Celebration } from "@/components/today/Celebration";
import { Brand, GradientFill, TabSpace, Txt } from "@/components/ui";
import { ON_SUN, RADIUS, SPACE } from "@/constants/theme";
import { useKeyboardShown } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

type IconName = ComponentProps<typeof Ionicons>["name"];

const TABS: { name: string; label: string; icon: IconName; iconActive: IconName }[] = [
  { name: "index", label: "Today", icon: "sunny-outline", iconActive: "sunny" },
  { name: "train", label: "Train", icon: "barbell-outline", iconActive: "barbell" },
  { name: "food", label: "Eat", icon: "restaurant-outline", iconActive: "restaurant" },
  { name: "trends", label: "Progress", icon: "stats-chart-outline", iconActive: "stats-chart" },
  { name: "coach", label: "Coach", icon: "chatbubble-ellipses-outline", iconActive: "chatbubble-ellipses" },
];
// app/(tabs)/body.tsx is only a redirect to Progress → Body, so it has no tab.

/** Screens reachable from the desktop sidebar only (phones reach them from Progress → Body). */
const SIDEBAR_EXTRA = [{ name: "connections", label: "Connections", icon: "git-network-outline" as IconName, iconActive: "git-network" as IconName }];

function NavItem({
  label,
  icon,
  active,
  onPress,
  onIntent,
  vertical,
  badge,
}: {
  label: string;
  icon: IconName;
  active: boolean;
  onPress: () => void;
  onIntent?: () => void;
  vertical: boolean;
  badge?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={onIntent}
      onFocus={onIntent}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      aria-selected={active}
      accessibilityLabel={label}
      style={({ pressed }) => [
        vertical ? styles.sideItem : styles.bottomItem,
        vertical && active && { backgroundColor: c.surface, borderColor: c.hairline, borderWidth: 1 },
        !vertical && active && { backgroundColor: c.chip },
        pressed && { transform: [{ scale: 0.95 }] },
      ]}
    >
      <View>
        <Ionicons name={icon} size={vertical ? 20 : 22} color={active ? (vertical ? c.primary : c.ink) : c.inkSubtle} />
        {badge && <View style={[styles.badge, { backgroundColor: c.primary, borderColor: vertical ? c.canvas : c.frosted }]} />}
      </View>
      <Txt
        variant={vertical ? (active ? "bodyStrong" : "body") : "footnote"}
        color={active ? c.ink : c.inkMuted}
        style={!vertical && { fontSize: 10, lineHeight: 14, marginTop: 2 }}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const typing = useKeyboardShown();
  const { c } = useTheme();
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  const name = useStore((s) => s.profile.name);
  const email = useStore((s) => s.email);
  const [account, setAccount] = useState(false);
  const workoutLive = useStore((s) => !!s.activeWorkout);
  const [adding, setAdding] = useState(false);
  const [log, setLog] = useState<QuickKind | null>(null);
  const preparedTabs = useRef(new Set<string>());
  const activeRoute = state.routes[state.index].name;
  const prepareTab = useCallback((name: string) => {
    if (preparedTabs.current.has(name)) return;
    preparedTabs.current.add(name);
    navigation.preload(name);
  }, [navigation]);

  useEffect(() => {
    preparedTabs.current.add(activeRoute);
  }, [activeRoute]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData || connection?.effectiveType?.includes("2g")) return;

    // Let the first screen render, then stagger the remaining tab loads.
    const timers = TABS.map(({ name }, index) =>
      setTimeout(() => prepareTab(name), 450 + index * 220),
    );
    return () => timers.forEach(clearTimeout);
  }, [prepareTab]);

  const items = state.routes.map((route, index) => {
    const cfg = TABS.find((t) => t.name === route.name);
    if (!cfg) return null;
    const active = state.index === index;
    return (
      <NavItem
        key={route.key}
        label={cfg.label}
        icon={active ? cfg.iconActive : cfg.icon}
        active={active}
        vertical={isWide}
        badge={cfg.name === "train" && workoutLive && !active}
        onIntent={Platform.OS === "web" && !active ? () => prepareTab(route.name) : undefined}
        onPress={() => {
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigation.navigate(route.name);
        }}
      />
    );
  });

  if (isWide) {
    return (
      <View style={[styles.sidebar, { backgroundColor: c.canvas, borderRightColor: c.hairline, paddingTop: insets.top + SPACE.xl }]}>
        <View style={{ paddingHorizontal: 12, marginBottom: SPACE.lg }}>
          <Brand />
        </View>
        <View style={{ gap: 4 }} accessibilityRole="tablist">
          {items}
        </View>
        <View style={[styles.sideDivider, { backgroundColor: c.hairline }]} />
        <View style={{ gap: 4 }} accessibilityRole="tablist">
          {SIDEBAR_EXTRA.map((x) => {
            const index = state.routes.findIndex((r) => r.name === x.name);
            if (index === -1) return null;
            const active = state.index === index;
            return (
              <NavItem
                key={x.name}
                label={x.label}
                icon={active ? x.iconActive : x.icon}
                active={active}
                vertical
                onIntent={Platform.OS === "web" && !active ? () => prepareTab(x.name) : undefined}
                onPress={() => navigation.navigate(x.name)}
              />
            );
          })}
        </View>
        <View style={{ flex: 1 }} />
        <View style={[styles.profileWrap, { borderTopColor: c.hairline }]}>
          <Pressable
            onPress={() => setAccount(true)}
            accessibilityRole="button"
            accessibilityLabel={`Account and settings for ${name || email}`}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.profile,
              (hovered || pressed) && { backgroundColor: c.surface, borderColor: c.hairline },
            ]}
          >
            <Avatar />
            <View style={{ flex: 1 }}>
              <Txt variant="captionStrong" numberOfLines={1}>
                {name || "You"}
              </Txt>
              <Txt variant="footnote" tone="muted" numberOfLines={1}>
                {email}
              </Txt>
            </View>
            <Ionicons name="settings-outline" size={18} color={c.inkSubtle} />
          </Pressable>
          <Txt variant="footnote" tone="muted" style={{ fontSize: 11, paddingHorizontal: 8, marginTop: 6 }}>
            {CREDIT}
          </Txt>
        </View>
        <AccountSheet visible={account} onClose={() => setAccount(false)} />
      </View>
    );
  }

  // Phones: a floating pill of tabs and a round Quick add button beside it.
  // Only the web can blur what's behind; in the apps the bar is solid, or the page's words show through its labels.
  const frosted = [
    { backgroundColor: Platform.OS === "web" ? c.frosted : c.surface, borderColor: c.hairline },
    Platform.OS === "web" && ({ backdropFilter: "saturate(180%) blur(24px)" } as ViewStyle),
  ];
  return (
    <View pointerEvents="box-none" style={[styles.floatWrap, { bottom: Math.max(insets.bottom, 10) }]}>
      {/* Hidden (not removed) while typing: the log sheets below must stay open. */}
      <View accessibilityRole="tablist" style={[styles.pill, ...frosted, typing && { display: "none" }]}>
        {items}
      </View>
      <Pressable
        onPress={() => setAdding(true)}
        accessibilityRole="button"
        accessibilityLabel="Quick add"
        style={({ pressed }) => [styles.plus, { overflow: "hidden" }, typing && { display: "none" }, pressed && { transform: [{ scale: 0.92 }] }]}
      >
        <GradientFill />
        <Ionicons name="add" size={28} color={ON_SUN} />
      </Pressable>
      <QuickAddSheet visible={adding} onClose={() => setAdding(false)} onLog={setLog} />
      <QuickLog kind={log} onClose={() => setLog(null)} />
    </View>
  );
}

/** Room the floating bar takes, for screens to keep their content clear of it. */
export const FLOAT_BAR = 64;

export default function TabsLayout() {
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  // While typing on a phone the floating bar steps aside, so screens drop the room kept for it.
  const typing = useKeyboardShown();
  return (
    <TabSpace.Provider value={isWide || typing ? 0 : FLOAT_BAR + Math.max(insets.bottom, 10) + 12}>
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, tabBarPosition: isWide ? "left" : "bottom" }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />
      ))}
    </Tabs>
    {/* Over every tab: rings can close from Train or Eat too. */}
    <Celebration />
    </TabSpace.Provider>
  );
}

const styles = StyleSheet.create({
  floatWrap: { position: "absolute", left: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  pill: { flex: 1, flexDirection: "row", height: FLOAT_BAR, padding: 5, borderRadius: RADIUS.pill, borderWidth: 1 },
  plus: { width: FLOAT_BAR, height: FLOAT_BAR, borderRadius: FLOAT_BAR / 2, alignItems: "center", justifyContent: "center" },
  bottomItem: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: RADIUS.pill },
  sidebar: { width: 240, borderRightWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingBottom: SPACE.lg },
  sideItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "transparent",
  },
  sideDivider: { height: StyleSheet.hairlineWidth, marginVertical: SPACE.md, marginHorizontal: 14 },
  badge: { position: "absolute", top: -2, right: -4, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  profileWrap: { paddingTop: SPACE.sm, borderTopWidth: StyleSheet.hairlineWidth },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "transparent",
  },
});
