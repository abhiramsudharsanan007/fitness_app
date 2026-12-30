// Account and settings: who's signed in, sync, appearance, shortcuts,
// sign out, and a full reset that asks for a typed confirmation.
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Children, isValidElement, ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Ionicons } from "@/components/ui/Icon";
import { Button, Field, GradientFill, Segmented, Sheet, Txt } from "@/components/ui";
import { APP_NAME } from "@/constants/brand";
import { ON_SUN, RADIUS, readableOnLight, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { deleteAccount, resetAllData, signOut, useAuthLink } from "@/lib/auth";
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

/** The short status on the profile card: "Synced 5 min ago". */
function syncShort(phase: string, at: number | null) {
  if (phase === "syncing") return "Saving…";
  if (phase === "offline") return "Offline, saved on this device";
  if (phase === "error") return "Not saved to your account";
  if (!at) return "Saved to your account";
  const mins = Math.round((Date.now() - at) / 60000);
  return `Synced ${mins < 1 ? "just now" : mins < 60 ? `${mins} min ago` : "over an hour ago"}`;
}

/** The person's initial. Quiet by default, as it only opens settings; `ring` is the gold one on the profile card. */
export function Avatar({ size = 32, ring }: { size?: number; ring?: boolean }) {
  const { c } = useTheme();
  const name = useStore((s) => s.profile.name);
  const email = useStore((s) => s.email);
  const letter = (name || email || "?").trim().slice(0, 1).toUpperCase();
  const face = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        ...(!ring && { backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline }),
      }}
    >
      {ring && <GradientFill />}
      <Txt variant={size > 40 ? "title" : "captionStrong"} maxFontSizeMultiplier={1} style={{ color: ring ? ON_SUN : c.ink }}>
        {letter}
      </Txt>
    </View>
  );
  if (!ring) return face;
  // A thin gold halo around it, like the orbit ring in the logo.
  return (
    <View style={{ padding: 2.5, borderRadius: size, borderWidth: 1.5, borderColor: "rgba(255,193,69,0.55)" }}>{face}</View>
  );
}

/** A settings row: a softly tinted icon, a label with an optional line under it, and a chevron for links. */
function LinkRow({
  icon,
  color,
  label,
  detail,
  onPress,
  tone,
  chevron = true,
  loading,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  label: string;
  detail?: string;
  onPress: () => void;
  tone?: "danger";
  chevron?: boolean;
  loading?: boolean;
}) {
  const { c } = useTheme();
  const hue = tone === "danger" ? c.danger : color;
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      accessibilityState={{ busy: !!loading }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.link, (hovered || pressed) && { backgroundColor: c.chip }]}
    >
      <IconTile icon={icon} color={hue} />
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="bodyStrong" color={tone === "danger" ? c.danger : undefined}>
          {label}
        </Txt>
        {detail ? (
          <Txt variant="footnote" tone="muted" numberOfLines={1}>
            {detail}
          </Txt>
        ) : null}
      </View>
      {loading ? <ActivityIndicator size="small" color={c.inkSubtle} /> : chevron ? <Ionicons name="chevron-forward" size={16} color={c.inkSubtle} /> : null}
    </Pressable>
  );
}

/** The icon on a row: the colour at low strength behind the icon in full colour. */
function IconTile({ icon, color: hue }: { icon: React.ComponentProps<typeof Ionicons>["name"]; color: string }) {
  const { scheme } = useTheme();
  // The soft dusk tones are made deeper on light panels so the icons stay crisp.
  const color = scheme === "light" ? readableOnLight(hue) : hue;
  return (
    <View style={[styles.rowIcon, { borderColor: `${color}33` }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: 0.16 }]} />
      <Ionicons name={icon} size={18} color={color} />
    </View>
  );
}

/** A preference: icon and label, with its control on the line below. */
function PrefRow({ icon, color, label, children }: { icon: React.ComponentProps<typeof Ionicons>["name"]; color: string; label: string; children: ReactNode }) {
  return (
    <View style={styles.pref}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconTile icon={icon} color={color} />
        <Txt variant="bodyStrong" style={{ flex: 1 }}>
          {label}
        </Txt>
      </View>
      {children}
    </View>
  );
}

/** Rows grouped on a softly raised panel, divided by lines that start after the icons. */
function Group({ label, children }: { label?: string; children: ReactNode }) {
  const { c } = useTheme();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={{ gap: 8 }}>
      {label ? (
        <Txt variant="footnote" tone="muted" style={{ paddingHorizontal: 6, letterSpacing: 0.4 }}>
          {label}
        </Txt>
      ) : null}
      <View style={[styles.group, { backgroundColor: c.raised, borderColor: c.hairline }]}>
        {items.map((child, i) => (
          <View key={child.key ?? i}>
            {i > 0 && <View style={[styles.divider, { backgroundColor: c.hairline }]} />}
            {child}
          </View>
        ))}
      </View>
    </View>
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
        <View style={{ gap: SPACE.lg }}>
          {/* Who's signed in, on the brand gradient; tapping goes to the profile. */}
          <Pressable
            onPress={() => go("/trends?view=body")}
            accessibilityRole="button"
            accessibilityLabel={`${name || "You"}, ${demo ? "sample data" : email}. ${demo ? "" : syncShort(sync.phase, sync.lastSyncedAt)}. Open profile and goals`}
            style={({ pressed }) => [styles.who, pressed && { transform: [{ scale: 0.985 }] }]}
          >
            <GradientFill tone="sky" />
            <View style={styles.sun} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <Avatar size={58} ring />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="tagline" color="#ffffff" numberOfLines={1}>
                  {name || "You"}
                </Txt>
                <Txt variant="caption" color="rgba(255,255,255,0.78)" numberOfLines={1}>
                  {demo ? "Exploring with sample data" : email}
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
            </View>
            {!demo && (
              <View style={styles.status}>
                <View style={[styles.statusDot, { backgroundColor: sync.phase === "error" ? "#ff9aa8" : sync.phase === "offline" ? "#ffd08a" : "#7cf0c8" }]} />
                <Txt variant="footnote" color="#ffffff">
                  {syncShort(sync.phase, sync.lastSyncedAt)}
                </Txt>
              </View>
            )}
          </Pressable>

          {!demo && (sync.phase === "error" || sync.phase === "offline") ? (
            <Txt variant="caption" tone={sync.phase === "error" ? "danger" : "muted"} accessibilityLiveRegion="polite" style={{ paddingHorizontal: 6, marginTop: -SPACE.sm }}>
              {syncLine(sync.phase, sync.lastSyncedAt, sync.error)}
            </Txt>
          ) : null}

          {demo ? (
            <View style={[styles.callout, { backgroundColor: c.raised, borderColor: c.hairline }]}>
              <Txt variant="bodyStrong">Keep your progress</Txt>
              <Txt variant="caption" tone="muted">
                Nothing in the demo is saved. A free account keeps your data on every device and turns on the AI coach and food logging.
              </Txt>
              <Button label="Create your free account" onPress={() => void signOut().then(close)} style={{ alignSelf: "flex-start", marginTop: 6 }} />
            </View>
          ) : null}

          <Group label="Preferences">
            <PrefRow icon={settings.appearance === "light" ? "sunny" : "moon"} color="#6fb4f5" label="Appearance">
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
            </PrefRow>
            <PrefRow icon="scale-outline" color="#4fc3d9" label="Body weight in">
              <Segmented
                value={settings.weightUnit ?? "kg"}
                onChange={(v) => setSettings({ weightUnit: v })}
                fill
                options={[
                  { value: "kg", label: "Kilograms" },
                  { value: "lb", label: "Pounds" },
                ]}
              />
            </PrefRow>
          </Group>

          <Group label="Your app">
            <LinkRow icon="person" color="#6fb4f5" label="Profile and goals" detail="Body goal, daily targets, your details" onPress={() => go("/trends?view=body")} />
            <LinkRow icon="git-network" color="#5ab4f0" label="Connections and imports" detail="Health Connect, imports, backups" onPress={() => go("/connections")} />
            {!demo && (
              <LinkRow icon="sync" color="#3fd6a8" label="Sync now" detail="Save and fetch changes from your other devices" chevron={false} loading={sync.phase === "syncing"} onPress={() => void syncNow("full")} />
            )}
          </Group>

          <Group label="Support">
            <LinkRow icon="help-circle" color="#f0a957" label="Help and how it works" detail="Every feature, in plain words" onPress={() => go("/help")} />
            <LinkRow icon="shield-checkmark" color="#6fd49a" label="Privacy and terms" detail="What's stored and who can see it" onPress={() => go("/legal")} />
          </Group>

          <Group label="Account">
            {!demo && (
              <LinkRow
                icon="lock-closed-outline"
                color="#6fb4f5"
                label="Change password"
                onPress={() => {
                  close();
                  useAuthLink.setState({ newPassword: true, fromLink: false, linkError: "" });
                }}
              />
            )}
            <LinkRow icon="log-out-outline" color="#a9a6c4" label={demo ? "Leave the demo" : "Sign out"} chevron={false} onPress={() => void signOut().then(close)} />
            {!demo && <LinkRow icon="trash-outline" color="#ff6b7d" label="Reset all data…" tone="danger" chevron={false} onPress={() => setConfirming("reset")} />}
            {!demo && <LinkRow icon="person-remove-outline" color="#ff6b7d" label="Delete account…" tone="danger" chevron={false} onPress={() => setConfirming("delete")} />}
          </Group>

          <View style={{ alignItems: "center", gap: 2, marginTop: SPACE.xs }}>
            <Txt variant="captionStrong" tone="muted">
              {APP_NAME} {Constants.expoConfig?.version ?? ""}
            </Txt>
            <Txt variant="footnote" tone="subtle">
              {CREDIT}
            </Txt>
          </View>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  who: {
    borderRadius: 26,
    padding: 18,
    gap: 14,
    overflow: "hidden",
  },
  // A soft light from the top-right corner, like the logo's sun.
  sun: {
    position: "absolute",
    top: -70,
    right: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "rgba(255,201,160,0.16)",
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  link: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pref: { gap: 12, padding: 14 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  group: { borderRadius: 22, borderWidth: 1, overflow: "hidden" },
  // Lines between rows start after the icon, as in native settings lists.
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 62 },
  callout: {
    borderRadius: 22,
    padding: 18,
    gap: 6,
    borderWidth: 1,
  },
  warning: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
});
