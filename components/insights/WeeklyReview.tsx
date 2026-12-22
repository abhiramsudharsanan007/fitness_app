// A short AI-written review of the last 7 days. One small call, then cached
// until the week rolls over, so it costs a few hundred tokens a week. The
// prompt lives on the server; the app sends this week's numbers.
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Card, IconBadge, Notice, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { periodKeys } from "@/lib/analytics";
import { weeklyReview } from "@/lib/api";
import { weeklyFacts } from "@/lib/coach";
import { todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";
import { lastWeek } from "@/lib/weekly";
import { WeekRecapSheet } from "./WeekRecapSheet";

export function WeeklyReview() {
  const { c } = useTheme();
  const review = useStore((s) => s.weeklyReview);
  const setReview = useStore((s) => s.setWeeklyReview);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recap, setRecap] = useState<string | null>(null);

  const from = periodKeys(7)[0];
  const current = review && review.from === from ? review : null;

  const write = async () => {
    setBusy(true);
    setError("");
    try {
      const text = await weeklyReview(weeklyFacts());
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
        <IconBadge icon="sparkles" color={c.primary} />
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
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </View>
      )}
      <Button label="See last week in numbers" variant="plain" onPress={() => setRecap(lastWeek(todayKey(), new Date().getHours()))} style={{ alignSelf: "flex-start", marginTop: SPACE.xs }} />
      {recap && <WeekRecapSheet monday={recap} onClose={() => setRecap(null)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: 12, alignItems: "flex-start", marginBottom: SPACE.md },
});
