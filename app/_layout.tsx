import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";

import { NewPasswordSheet } from "@/components/account/NewPasswordSheet";
import { Opening, SPLASH_FADE } from "@/components/ui/Opening";
import { UndoToast } from "@/components/ui/UndoToast";
import { Button, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { startAuth } from "@/lib/auth";
import { APP_FONTS } from "@/lib/fonts";
import { setHealthBackground } from "@/lib/health-background";
import { watchHealthConnect } from "@/lib/health-sync";
import { applyReminders } from "@/lib/reminders";
import { reminderPlan } from "@/lib/reminders-plan";
import { maybeUpdateTarget } from "@/lib/target-auto";
import { useStore } from "@/lib/store";
import { useSync } from "@/lib/sync";

SplashScreen.preventAutoHideAsync().catch(() => {});
// A quick hand-over to the animated opening, which waits for it (components/ui/Opening.tsx).
if (Platform.OS !== "web") SplashScreen.setOptions({ duration: SPLASH_FADE, fade: true });

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.canvas, padding: SPACE.lg, gap: SPACE.sm }}>
      <Txt variant="tagline" center>Zenith couldn’t load this page</Txt>
      <Button label={Platform.OS === "web" ? "Reload Zenith" : "Try again"} onPress={() => {
        if (Platform.OS === "web") window.location.reload();
        else void retry();
      }} />
    </View>
  );
}

/** True once saved data has been read from device storage. */
function useHydrated() {
  const [hydrated, setHydrated] = useState(useStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useStore.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);
  const hydrated = useHydrated();
  const token = useStore((s) => s.token);
  const onboarded = useStore((s) => s.onboarded);
  // After signing in, wait for the account's data before choosing a screen,
  // so a returning user on a new device isn't sent through setup again.
  const synced = useSync((s) => s.ready);
  const { c, scheme } = useTheme();

  // The web build is pre-rendered empty (saved data lives in the browser), so
  // the first render in the browser must be empty too, or React has to throw
  // away the page and redo it. Render the app from the second pass on.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!hydrated) return;
    startAuth();
    watchHealthConnect();
    maybeUpdateTarget();
  }, [hydrated]);
  // Android app: keep reading Health Connect while closed, if the user allowed it.
  const hcBackground = useStore((s) => s.healthConnect.on && !!s.healthConnect.background);
  useEffect(() => {
    if (hydrated) void setHealthBackground(hcBackground);
  }, [hydrated, hcBackground]);
  // Keep scheduled reminders in step with the settings and the medicine list.
  const reminders = useStore((s) => s.settings.reminders);
  const meds = useStore((s) => s.health.meds);
  const demo = useStore((s) => s.demo);
  useEffect(() => {
    if (hydrated) applyReminders(demo ? [] : reminderPlan(reminders, meds)).catch(() => {});
  }, [hydrated, reminders, meds, demo]);

  const ready = mounted && (fontsLoaded || !!fontError) && hydrated && (!token || synced);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!mounted) return null;
  if (!ready) return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.canvas, gap: SPACE.sm }}>
      <ActivityIndicator color={c.primary} />
      <Txt accessibilityLiveRegion="polite">{token && !synced ? "Loading your account…" : "Opening Zenith…"}</Txt>
    </View>
  );

  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: c.canvas, card: c.canvas, text: c.ink, primary: c.primary, border: c.hairline },
  };

  return (
    <ThemeProvider value={navTheme}>
      <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
        <Stack.Protected guard={!token}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={!!token && !onboarded}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={!!token && onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="metric/[kind]" options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="report" options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="help" options={{ animation: "slide_from_right" }} />
        </Stack.Protected>
        {/* Open to everyone. Kept last: when a guard redirects, the router falls back to the first screen it may show. */}
        <Stack.Screen name="legal" options={{ animation: "slide_from_right" }} />
      </Stack>
      {token && <NewPasswordSheet />}
      <UndoToast />
      {/* In the phone apps only: it carries on from the phone's splash screen. */}
      {Platform.OS !== "web" && <Opening />}
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
    </ThemeProvider>
  );
}
