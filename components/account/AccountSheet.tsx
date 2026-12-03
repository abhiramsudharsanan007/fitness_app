// Account and settings: who's signed in, sync, appearance, shortcuts,
// sign out, and a full reset that asks for a typed confirmation.
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Field, Segmented, Sheet, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { resetAllData, signOut } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { syncNow, useSync } from "@/lib/sync";

export const CREDIT = "Created by Abhru007™";

/** "Saved to your account 2 minutes ago", or why it isn't. */
export function syncLine(phase: string, at: number | null, error: string | null) {
  if (phase === "syncing") return "Saving to your account…";
  if (phase === "offline") return "Offline. Changes are kept on this device and saved to your account when you’re back online.";
  if (phase === "error") return `Couldn’t save to your account: ${error ?? "unknown error"}. Your data is safe on this device.`;
  if (!at) return "Your data is saved on this device and in your account.";
  const mins = Math.round((Date.now() - at) / 60000);
  return `Saved to your account ${mins < 1 ? "just now" : mins === 1 ? "a minute ago" : mins < 60 ? `${mins} minutes ago` : "over an hour ago"}.`;
}

export function Avatar({ size = 32 }: { size?: number }) {
  const { c } = useTheme();
  const name = useStore((s) => s.profile.name);
  const email = useStore((s) => s.email);
  const letter = (name || email || "?").trim().slice(0, 1).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
      <Txt variant={size > 40 ? "tagline" : "captionStrong"} style={{ color: c.onPrimary }}>
        {letter}
      </Txt>
    </View>
  );
}

function LinkRow({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.link, (hovered || pressed) && { backgroundColor: c.chip }]}
    >
      <Ionicons name={icon} size={18} color={c.primary} />
      <Txt style={{ flex: 1 }}>{label}</Txt>
      <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} />
    </Pressable>
  );
}

export function AccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const router = useRouter();
  const name = useStore((s) => s.profile.name);
  const email = useStore((s) => s.email);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const counts = useStore((s) => `${s.meals.length}|${s.workouts.length}|${Object.keys(s.days).length}|${s.weights.length}`);
  const sync = useSync();
  const demo = useStore((s) => s.demo);

  const [resetting, setResetting] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [meals, workouts, days, weights] = counts.split("|").map(Number);
  const close = () => {
    setResetting(false);
    setConfirm("");
    setError("");
    onClose();
  };
  const go = (path: "/body" | "/connections") => {
    close();
    router.navigate(path);
  };

  const reset = async () => {
    setBusy(true);
    setError("");
    try {
      await resetAllData();
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The reset didn’t finish. Nothing was deleted on this device.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={close} title={resetting ? "Reset all data" : "Account"}>
      {resetting ? (
        <View style={{ gap: SPACE.md }}>
          <View style={[styles.warning, { backgroundColor: c.canvas, borderColor: c.danger }]}>
            <Ionicons name="warning-outline" size={20} color={c.danger} />
            <Txt style={{ flex: 1 }}>
              This permanently deletes everything in your account and on this device: {meals} meals, {workouts} workouts, {days} days of steps, water and sleep, {weights} weigh-ins,
              your goals and your preferences. It can’t be undone. You stay signed in and start again from setup.
            </Txt>
          </View>
          <Field label="Type RESET to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} placeholder="RESET" />
          {error ? (
            <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
          <Button label="Delete everything" destructive full size="lg" loading={busy} disabled={confirm.trim().toUpperCase() !== "RESET"} onPress={reset} />
          <Button label="Keep my data" variant="plain" full onPress={() => setResetting(false)} />
        </View>
      ) : (
        <View style={{ gap: SPACE.lg }}>
          <View style={styles.who}>
            <Avatar size={52} />
            <View style={{ flex: 1 }}>
              <Txt variant="tagline" numberOfLines={1}>
                {name || "You"}
              </Txt>
              <Txt variant="caption" tone="muted" numberOfLines={1}>
                {email}
              </Txt>
            </View>
          </View>

          {demo ? (
            <View style={{ gap: SPACE.xs }}>
              <Txt variant="caption" tone="muted">
                You’re exploring with sample data. Nothing is saved to an account, and AI features need one.
              </Txt>
              <Button label="Create your free account" icon="person-add-outline" full onPress={() => void signOut().then(close)} />
            </View>
          ) : (
            <View style={{ gap: 6 }}>
              <Txt variant="caption" tone={sync.phase === "error" ? "danger" : "muted"} accessibilityLiveRegion="polite">
                {syncLine(sync.phase, sync.lastSyncedAt, sync.error)}
              </Txt>
              <Button label="Sync now" icon="sync" variant="plain" size="sm" loading={sync.phase === "syncing"} onPress={() => void syncNow("full")} style={{ alignSelf: "flex-start" }} />
            </View>
          )}

          <View style={{ gap: SPACE.xs }}>
            <Txt variant="captionStrong" tone="muted">
              Appearance
            </Txt>
            <Segmented
              value={settings.appearance}
              onChange={(v) => setSettings({ appearance: v })}
              fill
              options={[
                { value: "system", label: "Automatic" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
          </View>

          <View>
            <LinkRow icon="person-outline" label="Profile and goals" onPress={() => go("/body")} />
            <LinkRow icon="git-network-outline" label="Connections and imports" onPress={() => go("/connections")} />
          </View>

          <View style={{ gap: SPACE.xs }}>
            <Button label={demo ? "Leave the demo" : "Sign out"} icon="log-out-outline" variant="secondary" full onPress={() => void signOut().then(close)} />
            {!demo && <Button label="Reset all data…" variant="plain" destructive full onPress={() => setResetting(true)} />}
          </View>

          <Txt variant="footnote" tone="muted" center>
            {CREDIT}
          </Txt>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  link: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingHorizontal: 10, borderRadius: RADIUS.md },
  warning: { flexDirection: "row", gap: 10, padding: 14, borderRadius: RADIUS.md, borderWidth: 1 },
});
