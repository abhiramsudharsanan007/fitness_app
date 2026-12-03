import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, RADIUS } from "../../constants/theme";

// ─── Types ───────────────────────────────────────────────────

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface TabConfig {
  name: string;
  label: string;
  icon: IoniconName;
  iconActive: IoniconName;
  accent: string;
}

// ─── Tab Config ──────────────────────────────────────────────

const TABS: TabConfig[] = [
  {
    name: "index",
    label: "Workout",
    icon: "barbell-outline",
    iconActive: "barbell",
    accent: COLORS.primary,
  },
  {
    name: "coach",
    label: "AI Coach",
    icon: "sparkles-outline",
    iconActive: "sparkles",
    accent: "#A78BFA", // violet — matches coach screen
  },
  {
    name: "food",
    label: "Food Log",
    icon: "nutrition-outline",
    iconActive: "nutrition",
    accent: COLORS.amber, // amber for food
  },
  {
    name: "analytics",
    label: "Stats",
    icon: "stats-chart-outline",
    iconActive: "stats-chart",
    accent: COLORS.accent,
  },
];

// ─── Custom Tab Bar ───────────────────────────────────────────

function CustomTabBar({ state, descriptors, navigation }: any) {
  return (
    <View style={bar.wrapper} pointerEvents="box-none">
      <View style={bar.container}>
        {state.routes.map((route: any, index: number) => {
          const config = TABS.find((t) => t.name === route.name) ?? TABS[0];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={({ pressed }) => [bar.tab, pressed && { opacity: 0.75 }]}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={config.label}
            >
              {/* Active pill background */}
              {isFocused && (
                <View
                  style={[
                    bar.activePill,
                    {
                      backgroundColor: config.accent + "18",
                      borderColor: config.accent + "35",
                    },
                  ]}
                />
              )}

              {/* Glow dot above active tab */}
              {isFocused && (
                <View
                  style={[
                    bar.glowDot,
                    {
                      backgroundColor: config.accent,
                      shadowColor: config.accent,
                    },
                  ]}
                />
              )}

              {/* Icon */}
              <Ionicons
                name={isFocused ? config.iconActive : config.icon}
                size={isFocused ? 23 : 21}
                color={isFocused ? config.accent : COLORS.subtext}
              />

              {/* Label */}
              <Text
                style={[
                  bar.label,
                  isFocused
                    ? { color: config.accent, fontWeight: "900" as const }
                    : { color: COLORS.subtext, fontWeight: "500" as const },
                ]}
                numberOfLines={1}
              >
                {config.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const bar = StyleSheet.create({
  // Outer wrapper — floats above content
  wrapper: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 28 : 20,
    left: 24,
    right: 24,
    alignItems: "center",
    pointerEvents: "box-none",
  },

  // Pill container
  container: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 8,
    width: "100%",
    // Extra blur-like depth
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 20,
  },

  // Individual tab press area
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    gap: 4,
    borderRadius: RADIUS.lg,
    overflow: "visible",
  },

  // Pill background for active tab
  activePill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 6,
    right: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },

  // Glowing dot at the top edge of active tab
  glowDot: {
    position: "absolute",
    top: -1,
    width: 28,
    height: 3,
    borderRadius: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 8,
    elevation: 6,
  },

  label: {
    fontSize: 10,
    letterSpacing: 0.3,
  },
});

// ─── Tab Layout ───────────────────────────────────────────────

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Workout" }} />
      <Tabs.Screen name="coach" options={{ title: "AI Coach" }} />
      <Tabs.Screen name="food" options={{ title: "Food Log" }} />
      <Tabs.Screen name="analytics" options={{ title: "Stats" }} />
    </Tabs>
  );
}
