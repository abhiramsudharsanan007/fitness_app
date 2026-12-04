// Account and settings: who's signed in, sync, appearance, shortcuts,
// sign out, and a full reset that asks for a typed confirmation.
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Divided, Field, GradientFill, Segmented, Sheet, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { deleteAccount, resetAllData, signOut } from "@/lib/auth";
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
  const name = useStore((s) => s.profile.name);
  const email = useStore((s) => s.email);
  const letter = (name || email || "?").trim().slice(0, 1).toUpperCase();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <GradientFill />
      <Txt variant={size > 40 ? "tagline" : "captionStrong"} style={{ color: "#ffffff" }}>
        {letter}
      </Txt>
    </View>
  );
}

/** A settings row: a solid rounded icon, a label and (for links) a chevron. */
function LinkRow({
  icon,
  color,
  label,
  onPress,
  tone,
  chevron = true,
  loading,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  label: string;
  onPress: () => void;
  tone?: "danger";
  chevron?: boolean;
  loading?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!loading }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.link, (hovered || pressed) && { backgroundColor: c.chip }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: color }]}>
        <Ionicons name={icon} size={17} color="#ffffff" />
      </View>
      <Txt variant="body" color={tone === "danger" ? c.danger : undefined} style={{ flex: 1 }}>
        {loading ? "Saving…" : label}
      </Txt>
      {chevron && <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} />}
    </Pressable>
  );
}

/** Rows grouped on a softly raised panel. */
function Group({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[styles.group, { backgroundColor: c.raised, borderColor: c.hairline }]}>
      <Divided>{children}</Divided>
    </View>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Txt variant="captionStrong" tone="muted" style={{ paddingHorizontal: 4, marginBottom: -4 }}>
      {children}
    </Txt>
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

  // Which irreversible action is being confirmed, if any.
  const [confirming, setConfirming] = useState<null | "reset" | "delete">(null);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [meals, workouts, days, weights] = counts.split("|").map(Number);
  const word = confirming === "delete" ? "DELETE" : "RESET";
  const close = () => {
    setConfirming(null);
    setConfirm("");
    setError("");
    onClose();
  };
  const go = (path: "/trends?view=body" | "/connections" | "/legal" | "/help") => {
    close();
    router.navigate(path);
  };

  const reset = async () => {
    setBusy(true);
    setError("");
    try {
      if (confirming === "delete") await deleteAccount();
      else await resetAllData();
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The reset didn’t finish. Nothing was deleted on this device.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={close} title={confirming === "delete" ? "Delete account" : confirming === "reset" ? "Reset all data" : "Account"}>
      {confirming ? (
        <View style={{ gap: SPACE.md }}>
          <View style={[styles.warning, { backgroundColor: c.raised, borderColor: c.danger }]}>
            <Ionicons name="warning-outline" size={20} color={c.danger} />
            <Txt style={{ flex: 1 }}>
              {confirming === "delete"
                ? `This permanently deletes your account and everything in it: ${meals} meals, ${workouts} workouts, ${days} days of steps, water and sleep, ${weights} weigh-ins, your goals and your preferences. Your login is removed too, so you’ll need to sign up again to come back. It can’t be undone.`
                : `This permanently deletes everything in your account and on this device: ${meals} meals, ${workouts} workouts, ${days} days of steps, water and sleep, ${weights} weigh-ins, your goals and your preferences. It can’t be undone. You stay signed in and start again from setup.`}
            </Txt>
          </View>
          <Field label={`Type ${word} to confirm`} value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} placeholder={word} />
          {error ? (
            <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
          <Button
            label={confirming === "delete" ? "Delete my account" : "Delete everything"}
            destructive
            full
            size="lg"
            loading={busy}
            disabled={confirm.trim().toUpperCase() !== word}
            onPress={reset}
          />
          <Button label={confirming === "delete" ? "Keep my account" : "Keep my data"} variant="plain" full onPress={() => setConfirming(null)} />
        </View>
      ) : (
        <View style={{ gap: SPACE.md }}>
          {/* Who's signed in; tapping goes to the profile. */}
          <Pressable
            onPress={() => go("/trends?view=body")}
            accessibilityRole="button"
            accessibilityLabel={`${name || "You"}, ${email}. Open profile and goals`}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.who,
              { backgroundColor: c.raised, borderColor: c.hairline },
              (hovered || pressed) && { backgroundColor: c.chip },
            ]}
          >
            <Avatar size={56} />
            <View style={{ flex: 1 }}>
              <Txt variant="tagline" numberOfLines={1}>
                {name || "You"}
              </Txt>
              <Txt variant="caption" tone="muted" numberOfLines={1}>
                {demo ? "Exploring with sample data" : email}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} />
          </Pressable>

          {demo ? (
            <View style={[styles.callout, { borderColor: c.hairline }]}>
              <GradientFill />
              <View style={styles.calloutTint} />
              <Txt variant="bodyStrong" color="#ffffff">
                Keep your progress
              </Txt>
              <Txt variant="caption" color="rgba(255,255,255,0.82)">
                Nothing in the demo is saved. A free account keeps your data on every device and turns on the AI coach and food logging.
              </Txt>
              <Pressable
                onPress={() => void signOut().then(close)}
                accessibilityRole="button"
                accessibilityLabel="Create your free account"
                style={({ pressed }) => [styles.calloutBtn, pressed && { transform: [{ scale: 0.96 }] }]}
              >
                <Txt variant="captionStrong" color="#2a1f6b">
                  Create your free account
                </Txt>
              </Pressable>
            </View>
          ) : (
            <Txt variant="caption" tone={sync.phase === "error" ? "danger" : "muted"} accessibilityLiveRegion="polite" style={{ paddingHorizontal: 4 }}>
              {syncLine(sync.phase, sync.lastSyncedAt, sync.error)}
            </Txt>
          )}

          <SectionLabel>Appearance</SectionLabel>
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

          <SectionLabel>Body weight in</SectionLabel>
          <Segmented
            value={settings.weightUnit ?? "kg"}
            onChange={(v) => setSettings({ weightUnit: v })}
            fill
            options={[
              { value: "kg", label: "Kilograms" },
              { value: "lb", label: "Pounds" },
            ]}
          />

          <SectionLabel>Settings</SectionLabel>
          <Group>
            <LinkRow icon="person" color="#7364e8" label="Profile and goals" onPress={() => go("/trends?view=body")} />
            <LinkRow icon="git-network" color="#3b9fd8" label="Connections and imports" onPress={() => go("/connections")} />
            <LinkRow icon="help-circle" color="#d08a3c" label="Help and how it works" onPress={() => go("/help")} />
            <LinkRow icon="shield-checkmark" color="#5b8f7e" label="Privacy and terms" onPress={() => go("/legal")} />
            {!demo && <LinkRow icon="sync" color="#2fb39a" label="Sync now" chevron={false} loading={sync.phase === "syncing"} onPress={() => void syncNow("full")} />}
          </Group>

          <Group>
            <LinkRow icon="log-out-outline" color="#6b6880" label={demo ? "Leave the demo" : "Sign out"} chevron={false} onPress={() => void signOut().then(close)} />
            {!demo && <LinkRow icon="trash-outline" color="#d9475a" label="Reset all data…" tone="danger" chevron={false} onPress={() => setConfirming("reset")} />}
            {!demo && <LinkRow icon="person-remove-outline" color="#b03a4a" label="Delete account…" tone="danger" chevron={false} onPress={() => setConfirming("delete")} />}
          </Group>

          <Txt variant="footnote" tone="muted" center style={{ marginTop: SPACE.xs }}>
            {CREDIT}
          </Txt>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  who: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
  },
  link: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  group: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  callout: {
    borderRadius: 22,
    padding: 18,
    gap: 6,
    overflow: "hidden",
    borderWidth: 1,
  },
  // A soft light from the top-right corner, like the logo's sun.
  calloutTint: {
    position: "absolute",
    top: -60,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(255,201,160,0.18)",
  },
  calloutBtn: {
    alignSelf: "flex-start",
    marginTop: 8,
    backgroundColor: "#ffffff",
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  warning: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
});
