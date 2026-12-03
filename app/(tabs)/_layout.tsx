import { Ionicons } from "@/components/ui/Icon";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Tabs } from "expo-router";
import { ComponentProps, useState } from "react";
import { Platform, Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccountSheet, Avatar, CREDIT } from "@/components/account/AccountSheet";
import { Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

type IconName = ComponentProps<typeof Ionicons>["name"];

const TABS: { name: string; label: string; icon: IconName; iconActive: IconName }[] = [
  { name: "index", label: "Today", icon: "sunny-outline", iconActive: "sunny" },
  { name: "train", label: "Train", icon: "barbell-outline", iconActive: "barbell" },
  { name: "food", label: "Eat", icon: "restaurant-outline", iconActive: "restaurant" },
  { name: "trends", label: "Trends", icon: "stats-chart-outline", iconActive: "stats-chart" },
  { name: "coach", label: "Coach", icon: "chatbubble-ellipses-outline", iconActive: "chatbubble-ellipses" },
  { name: "body", label: "Body", icon: "body-outline", iconActive: "body" },
];

/** Screens reachable from the desktop sidebar only (phones reach them from Body). */
const SIDEBAR_EXTRA = [{ name: "connections", label: "Connections", icon: "git-network-outline" as IconName, iconActive: "git-network" as IconName }];

function NavItem({
  label,
  icon,
  active,
  onPress,
  vertical,
  badge,
}: {
  label: string;
  icon: IconName;
  active: boolean;
  onPress: () => void;
  vertical: boolean;
  badge?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        vertical ? styles.sideItem : styles.bottomItem,
        vertical && active && { backgroundColor: c.surface, borderColor: c.hairline, borderWidth: 1 },
        pressed && { transform: [{ scale: 0.95 }] },
      ]}
    >
      <View>
        <Ionicons name={icon} size={vertical ? 20 : 24} color={active ? c.primary : c.inkSubtle} />
        {badge && <View style={[styles.badge, { backgroundColor: c.primary, borderColor: vertical ? c.canvas : c.frosted }]} />}
      </View>
      <Txt
        variant={vertical ? (active ? "bodyStrong" : "body") : "footnote"}
        color={active ? (vertical ? c.ink : c.primary) : c.inkMuted}
        style={!vertical && { fontSize: 10, lineHeight: 12, marginTop: 2 }}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  const name = useStore((s) => s.profile.name);
  const email = useStore((s) => s.email);
  const [account, setAccount] = useState(false);
  const workoutLive = useStore((s) => !!s.activeWorkout);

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
        <Txt variant="tagline" style={{ paddingHorizontal: 14, marginBottom: SPACE.lg }}>
          Fitness
        </Txt>
        <View style={{ gap: 4 }} accessibilityRole="tablist">
          {items}
        </View>
        <View style={[styles.sideDivider, { backgroundColor: c.hairline }]} />
        <View style={{ gap: 4 }}>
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
          <Txt variant="footnote" tone="muted" style={{ fontSize: 11, opacity: 0.8, paddingHorizontal: 8, marginTop: 6 }}>
            {CREDIT}
          </Txt>
        </View>
        <AccountSheet visible={account} onClose={() => setAccount(false)} />
      </View>
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bottom,
        { backgroundColor: c.frosted, borderTopColor: c.hairline, paddingBottom: Math.max(insets.bottom, 8) },
        Platform.OS === "web" && ({ backdropFilter: "saturate(180%) blur(20px)" } as ViewStyle),
      ]}
    >
      {items}
    </View>
  );
}

export default function TabsLayout() {
  const { isWide } = useLayout();
  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, tabBarPosition: isWide ? "left" : "bottom" }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bottom: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  bottomItem: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 48 },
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
