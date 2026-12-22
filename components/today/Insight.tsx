// Today's "next best action" (lib/insight.ts): one timely nudge on a soft
// gradient card, with a button that does the obvious next step (often in one
// tap, like logging the usual breakfast) and "Not now" to see the next one.
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useShallow } from "zustand/react/shallow";

import { WeekRecapSheet } from "@/components/insights/WeekRecapSheet";
import type { QuickKind } from "@/components/health/QuickLog";
import { GradientFill, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { timeNow, todayKey } from "@/lib/date";
import { dailyInsight } from "@/lib/insight";
import { hasNutritionTargets } from "@/lib/health";
import { useStore } from "@/lib/store";
import { usualCopy } from "@/lib/usual";
import { recapWeek, weekRecap } from "@/lib/weekly";

/** The current hour, refreshed every 10 minutes so the nudge follows the day. */
function useHour() {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const t = setInterval(() => setHour(new Date().getHours()), 10 * 60 * 1000);
    return () => clearInterval(t);
  }, []);
  return hour;
}

// Waved-away nudges, for this day only. Module level, so they stay away while
// the user moves between tabs; a reload brings them back, which is fine.
let skipped: { day: string; keys: string[] } = { day: "", keys: [] };

export function Insight({ onLog }: { onLog: (kind: QuickKind) => void }) {
  const router = useRouter();
  const hour = useHour();
  const today = todayKey();
  const [skip, setSkip] = useState(() => (skipped.day === today ? skipped.keys : []));
  const [done, setDone] = useState("");
  const addMeal = useStore((s) => s.addMeal);
  const hasTargets = useStore((s) => hasNutritionTargets(s.profile));
  const data = useStore(useShallow((s) => ({ meals: s.meals, days: s.days, workouts: s.workouts, weights: s.weights, targets: s.targets, prefs: s.foodPrefs })));
  const plan = useStore((s) => s.plan);
  const recapSeen = useStore((s) => s.settings.recapSeen);
  const setSettings = useStore((s) => s.setSettings);
  const [recapOpen, setRecapOpen] = useState<string | null>(null);
  // The finished week, if it has something in it and hasn't been looked at.
  const recap = useMemo(() => {
    const monday = recapWeek(today, hour);
    return monday && monday !== recapSeen && weekRecap(monday, { ...data, plan, nutrition: hasTargets, today }).logged > 0 ? monday : null;
  }, [today, hour, recapSeen, data, plan, hasTargets]);
  const recapSheet = recapOpen && <WeekRecapSheet monday={recapOpen} onClose={() => setRecapOpen(null)} />;
  // The streak itself is on the week strip.
  const insight = useMemo(() => dailyInsight({ today, hour, recap, skip: [...skip, "streak", ...(hasTargets ? [] : ["protein", "rings"])], ...data }), [data, hasTargets, hour, recap, skip, today]);

  // A short "Logged" note replaces the card for a moment after a one-tap log.
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(""), 2500);
    return () => clearTimeout(t);
  }, [done]);

  if (done) {
    return (
      <View style={[styles.card, styles.doneCard]} accessibilityLiveRegion="polite">
        <GradientFill />
        <View style={styles.row}>
          <View style={styles.icon}>
            <Ionicons name="checkmark" size={18} color="#ffffff" />
          </View>
          <Txt variant="bodyStrong" color="#ffffff" style={{ flex: 1, alignSelf: "center" }}>
            {done}
          </Txt>
        </View>
      </View>
    );
  }
  if (!insight) return recapSheet || null;

  const act = insight.action;
  const onPress = () => {
    if (!act) return;
    if (act.recap) {
      setRecapOpen(act.recap);
      setSettings({ recapSeen: act.recap });
    } else if (act.usual) {
      const copy = usualCopy(act.usual);
      addMeal({ ...copy, date: today, time: timeNow() });
      setDone(`${copy.name} logged for ${copy.meal}.`);
    } else if (act.log) onLog(act.log);
    else if (act.to) router.navigate(act.to);
  };
  const notNow = () => {
    if (act?.recap) setSettings({ recapSeen: act.recap });
    const keys = [...skip, insight.key];
    skipped = { day: today, keys };
    setSkip(keys);
  };

  return (
    <>
    <View style={styles.card}>
      <GradientFill />
      {/* A low sun in the corner, like the logo. */}
      <View style={styles.sun} />
      <View style={styles.row} accessible accessibilityLabel={`${insight.title}. ${insight.body}`}>
        <View style={styles.icon}>
          <Ionicons name={insight.icon} size={18} color="#ffffff" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong" color="#ffffff">
            {insight.title}
          </Txt>
          <Txt variant="caption" color="rgba(255,255,255,0.85)">
            {insight.body}
          </Txt>
        </View>
      </View>
      <View style={styles.actions}>
        {act && (
          <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && { transform: [{ scale: 0.96 }] }]}>
            <Txt variant="captionStrong" color="#2a1f6b">
              {act.label}
            </Txt>
          </Pressable>
        )}
        <Pressable
          onPress={notNow}
          accessibilityRole="button"
          accessibilityLabel={act ? "Not now, show the next suggestion" : "Got it, hide this"}
          hitSlop={6}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.later, (pressed || hovered) && { backgroundColor: "rgba(255,255,255,0.12)" }]}
        >
          <Txt variant="captionStrong" color="rgba(255,255,255,0.85)">
            {act ? "Not now" : "Got it"}
          </Txt>
        </Pressable>
      </View>
    </View>
    {recapSheet}
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.xl, padding: 18, gap: SPACE.sm, overflow: "hidden" },
  doneCard: { paddingVertical: 14 },
  sun: { position: "absolute", top: -70, right: -50, width: 190, height: 190, borderRadius: 95, backgroundColor: "rgba(255,201,160,0.16)" },
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: 46 },
  button: { backgroundColor: "#ffffff", borderRadius: RADIUS.pill, paddingHorizontal: 16, paddingVertical: 8 },
  later: { borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 8 },
});
