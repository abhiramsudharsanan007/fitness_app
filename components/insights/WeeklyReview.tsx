// A short AI-written review of the last 7 days. One small call, then cached
// until the week rolls over, so it costs a few hundred tokens a week.
import { Ionicons } from "@/components/ui/Icon";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Card, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { periodKeys, summarize, topExercises } from "@/lib/analytics";
import { aiGenerate } from "@/lib/api";
import { formatNumber } from "@/lib/date";
import { useStore } from "@/lib/store";

function buildPrompt() {
  const s = useStore.getState();
  const logs = { meals: s.meals, days: s.days, workouts: s.workouts, weights: s.weights, targets: s.targets };
  const keys = periodKeys(7);
  const now = summarize(keys, logs);
  const before = summarize(periodKeys(7, 1), logs);
  const lifts = topExercises(keys, s.workouts, 3).map((l) => l.name).join(", ");
  const f = (n: number, d = 0) => formatNumber(n, d);
  const facts = [
    `Goal: ${f(s.profile.weight, 1)} kg now, aiming for ${f(s.profile.goalWeight, 1)} kg.`,
    `Targets: ${f(s.targets.kcal)} kcal, ${s.targets.protein} g protein, ${f(s.targets.steps)} steps, ${s.targets.sleepHours} h sleep.`,
    `This week: food logged ${now.foodDays}/7 days, avg ${f(now.avgKcal)} kcal (prev ${f(before.avgKcal)}), protein ${f(now.avgProtein)} g (prev ${f(before.avgProtein)}).`,
    `Workouts ${now.workouts} (prev ${before.workouts}), ${f(now.volume)} kg volume${lifts ? `, mostly ${lifts}` : ""}.`,
    `Steps avg ${f(now.avgSteps)}, sleep avg ${f(now.avgSleep, 1)} h, water avg ${f(now.avgWaterMl / 1000, 1)} L.`,
    now.weightStart !== undefined && now.weightEnd !== undefined ? `Weight ${f(now.weightStart, 1)} → ${f(now.weightEnd, 1)} kg.` : "No weigh-ins this week.",
    `All three rings closed on ${now.perfectDays} days.`,
  ].join("\n");
  return `You are a friendly, evidence-based coach writing a weekly review inside a health app.
Write 3 short parts, plain text, no headings:
- One sentence on the overall week.
- Two "-" bullets on what went well, with numbers.
- Two "-" bullets with specific, doable changes for next week.
Under 110 words. No medical advice.

${facts}`;
}

export function WeeklyReview() {
  const { c } = useTheme();
  const review = useStore((s) => s.weeklyReview);
  const setReview = useStore((s) => s.setWeeklyReview);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const from = periodKeys(7)[0];
  const current = review && review.from === from ? review : null;

  const write = async () => {
    setBusy(true);
    setError("");
    try {
      const text = await aiGenerate(buildPrompt(), { maxTokens: 320, temperature: 0.5 });
      setReview({ from, text: text.trim(), at: Date.now() });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't write the review. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const lines = (current?.text ?? "").replace(/\*\*(.+?)\*\*/g, "$1").split("\n").filter((l) => l.trim());

  return (
    <Card>
      <View style={styles.head}>
        <View style={[styles.badge, { backgroundColor: c.canvas }]}>
          <Ionicons name="sparkles" size={18} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="tagline">Weekly review</Txt>
          <Txt variant="caption" tone="muted">
            {current ? `Written ${new Date(current.at).toLocaleDateString(undefined, { weekday: "long" })} from your last 7 days` : "Your coach reads the last 7 days and suggests two changes for next week."}
          </Txt>
        </View>
      </View>
      {current ? (
        <View style={{ gap: 8 }}>
          {lines.map((l, i) => {
            const bullet = /^\s*[-*•]\s+/.test(l);
            const t = l.replace(/^\s*[-*•]\s+/, "");
            return bullet ? (
              <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                <Txt tone="muted">•</Txt>
                <Txt style={{ flex: 1 }}>{t}</Txt>
              </View>
            ) : (
              <Txt key={i} variant={i === 0 ? "bodyStrong" : "body"}>
                {t}
              </Txt>
            );
          })}
          <Button label="Write again" variant="plain" icon="refresh" onPress={write} loading={busy} />
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Button label="Write my weekly review" icon="sparkles" onPress={write} loading={busy} />
          {error ? (
            <Txt variant="caption" tone="danger">
              {error}
            </Txt>
          ) : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: 12, alignItems: "flex-start", marginBottom: SPACE.md },
  badge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
