// Best estimated one-rep max for each lift, and how far it has come.
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Card, Divided, SectionTitle, Txt } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, relativeDay } from "@/lib/date";
import { personalRecords } from "@/lib/records";
import { useStore } from "@/lib/store";

export function Records() {
  const { c } = useTheme();
  const workouts = useStore((s) => s.workouts);
  const records = useMemo(() => personalRecords(workouts), [workouts]);
  const [all, setAll] = useState(false);
  if (!records.length) return null;
  const shown = all ? records : records.slice(0, 5);
  return (
    <Card>
      <SectionTitle title="Personal records" detail="Best estimated one-rep max" />
      <Divided>
        {shown.map((r) => {
          const gain = r.first > 0 ? (r.latest - r.first) / r.first : 0;
          return (
            <View key={r.name} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong" numberOfLines={1}>
                  {r.name}
                </Txt>
                <Txt variant="caption" tone="muted" num>
                  {formatNumber(r.best.weight, 1)} kg × {r.best.reps}, {relativeDay(r.best.date)}
                </Txt>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Txt variant="bodyStrong" num>
                  {formatNumber(r.best.e1rm)}
                  <Txt variant="caption" tone="muted">
                    {" "}
                    kg
                  </Txt>
                </Txt>
                {r.sessions > 1 && Math.abs(gain) >= 0.005 ? (
                  <Txt variant="footnote" num color={gain > 0 ? c.success : c.inkMuted}>
                    {gain > 0 ? "↑" : "↓"} {Math.round(Math.abs(gain) * 100)}% since first
                  </Txt>
                ) : (
                  <Txt variant="footnote" tone="muted" num>
                    {r.sessions} {r.sessions === 1 ? "session" : "sessions"}
                  </Txt>
                )}
              </View>
            </View>
          );
        })}
      </Divided>
      {records.length > 5 && <Button label={all ? "Show fewer" : `Show all ${records.length}`} variant="plain" onPress={() => setAll(!all)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
});
