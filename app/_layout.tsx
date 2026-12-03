import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { Stack, useRouter, useSegments, useRootNavigationState } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import "react-native-reanimated";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useStore } from "./store";

export const unstable_settings = {
  anchor: "(tabs)",
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const token = useStore((s) => s.token);
  const profile = useStore((s) => s.profile);
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (!navigationState?.key || !segments.length) return;

    const inAuthGroup = segments[0] === "(auth)";
    const inOnboarding = segments[0] === "(onboarding)";
    const needsOnboarding = profile?.weight === 0;

    if (!token && !inAuthGroup) {
      setTimeout(() => router.replace("/(auth)/login"), 1);
    } else if (token) {
      if (needsOnboarding && !inOnboarding) {
        setTimeout(() => router.replace("/(onboarding)/wizard"), 1);
      } else if (!needsOnboarding && (inAuthGroup || inOnboarding)) {
        setTimeout(() => router.replace("/(tabs)"), 1);
      }
    }
  }, [token, profile?.weight, segments, navigationState?.key, router]);

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
