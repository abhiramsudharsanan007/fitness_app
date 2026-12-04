// The doctor report: the last 30 or 90 days on one page (lib/report.ts), laid
// out to read well on screen and to print or save as a PDF from the browser.
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useShallow } from "zustand/react/shallow";

import { Button, Card, Screen, Segmented, Txt } from "@/components/ui";
import { APP_NAME } from "@/constants/brand";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, relativeDay, todayKey } from "@/lib/date";
import { buildReport } from "@/lib/report";
import { useStore } from "@/lib/store";

// On paper: white page, dark text, no buttons or app background.
const PRINT_CSS = `@media print {
  html, body, body * { background: #fff !important; color: #111 !important; box-shadow: none !important; }
  [data-noprint], [aria-label="Back"] { display: none !important; }
  [data-card] { border: 1px solid #ccc !important; break-inside: avoid; }
}`;

// react-native-web turns dataSet into data-* attributes, which the print CSS uses.
const NOPRINT = { dataSet: { noprint: "1" } } as object;
const CARD = { dataSet: { card: "1" } } as object;

function Line({ label, value }: { label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.line, { borderTopColor: c.hairline }]}>
      <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt variant="captionStrong" num style={{ textAlign: "right", flexShrink: 1 }}>
        {value}
      </Txt>
    </View>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View {...CARD} style={styles.block}>
      <Card>
        <Txt variant="tagline" style={{ marginBottom: SPACE.sm }}>
          {title}
        </Txt>
        {children}
      </Card>
    </View>
  );
}

export default function DoctorReport() {
  const router = useRouter();
  const { c } = useTheme();
  const [range, setRange] = useState(90);
  const data = useStore(useShallow((s) => ({ days: s.days, meals: s.meals, weights: s.weights, workouts: s.workouts, targets: s.targets, health: s.health, profile: s.profile })));
  const r = useMemo(() => buildReport({ today: todayKey(), range, ...data }), [data, range]);
  const p = data.profile;
  const m = data.health.medical;

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = document.createElement("style");
    el.textContent = PRINT_CSS;
    document.head.appendChild(el);
    return () => el.remove();
  }, []);

  const none = "Not logged";
  return (
    <Screen title="Doctor report" subtitle={`${relativeDay(r.from)} to ${relativeDay(r.to).toLowerCase()}`} onBack={() => (router.canGoBack() ? router.back() : router.navigate("/trends?view=health"))}>
      <View style={{ gap: SPACE.stack }}>
        <View {...NOPRINT} style={{ gap: SPACE.sm }}>
          <Segmented value={range} onChange={setRange} options={[{ value: 30, label: "30 days" }, { value: 90, label: "90 days" }]} />
          {Platform.OS === "web" && <Button label="Print or save as PDF" icon="print" onPress={() => window.print()} />}
        </View>

        <Block title={`${p.name || "Health summary"}`}>
          <Line label="Age, sex" value={`${p.age || "–"}, ${p.sex}`} />
          <Line label="Height" value={p.height ? `${p.height} cm` : none} />
          <Line label="Blood group" value={m.bloodGroup ?? none} />
          {m.allergies ? <Line label="Allergies" value={m.allergies} /> : null}
          {m.conditions ? <Line label="Conditions" value={m.conditions} /> : null}
          <Line label="Report" value={`${r.days} days, made ${new Date().toLocaleDateString()} with ${APP_NAME}`} />
        </Block>

        <Block title="Vitals">
          <Line label="Blood pressure" value={r.bp ? `${r.bp.avgSys}/${r.bp.avgDia} average (top ${r.bp.minSys}–${r.bp.maxSys}), ${r.bp.count} readings` : none} />
          <Line label="Resting heart rate" value={r.restingHr ? `${r.restingHr.avg} bpm average, ${r.restingHr.count} readings` : none} />
          <Line label="Fasting glucose" value={r.fastingGlucose ? `${r.fastingGlucose.avg} mg/dL average, ${r.fastingGlucose.count} readings` : none} />
          {r.otherGlucose ? <Line label="Other glucose" value={`${r.otherGlucose.avg} mg/dL average, ${r.otherGlucose.count} readings`} /> : null}
          <Line label="Blood oxygen" value={r.spo2 ? `lowest ${r.spo2.min}%, ${r.spo2.count} readings` : none} />
        </Block>

        <Block title="Body and lifestyle">
          <Line label="Weight" value={r.weight ? `${r.weight.first} → ${r.weight.latest} kg (trend ${r.weight.trendChange > 0 ? "+" : ""}${r.weight.trendChange} kg), ${r.weight.count} weigh-ins` : none} />
          <Line label="Sleep" value={r.sleep.avg ? `${r.sleep.avg} h a night over ${r.sleep.nights} nights${r.sleep.consistency !== null ? `, consistency ${r.sleep.consistency}/100` : ""}` : none} />
          <Line label="Steps" value={r.activity.avgSteps ? `${formatNumber(r.activity.avgSteps)} a day` : none} />
          <Line label="Workouts" value={`${r.activity.workouts} in ${r.days} days`} />
          <Line label="Food" value={r.food.days ? `${formatNumber(r.food.avgKcal ?? 0)} kcal and ${r.food.avgProtein} g protein a day (${r.food.days} days logged)` : none} />
        </Block>

        {r.meds.length > 0 && (
          <Block title="Medicines and supplements">
            {r.meds.map((x) => (
              <Line key={x.name} label={[x.name, x.dose, x.when].filter(Boolean).join(", ")} value={x.takenPct === null ? "–" : `taken ${x.takenPct}% of days`} />
            ))}
          </Block>
        )}

        {r.alerts.length > 0 && (
          <Block title="Flagged by the app">
            {r.alerts.map((a) => (
              <View key={a.title} style={{ paddingVertical: 6 }}>
                <Txt variant="captionStrong">{a.title}</Txt>
                <Txt variant="caption" tone="muted">
                  {a.body}
                </Txt>
              </View>
            ))}
          </Block>
        )}

        {r.readings.length > 0 && (
          <Block title="Recent readings">
            <View style={[styles.tr, { backgroundColor: c.raised }]}>
              {["Date", "BP", "HR", "Glucose", "SpO₂"].map((h) => (
                <Txt key={h} variant="footnote" tone="muted" style={h === "Glucose" ? styles.wide : styles.td}>
                  {h}
                </Txt>
              ))}
            </View>
            {r.readings.map((x) => (
              <View key={x.date} style={[styles.tr, { borderTopColor: c.hairline, borderTopWidth: StyleSheet.hairlineWidth }]}>
                <Txt variant="footnote" num style={styles.td}>
                  {x.date.slice(5)}
                </Txt>
                <Txt variant="footnote" num style={styles.td}>
                  {x.bp ?? ""}
                </Txt>
                <Txt variant="footnote" num style={styles.td}>
                  {x.hr ?? ""}
                </Txt>
                <Txt variant="footnote" num style={styles.wide}>
                  {x.glucose ?? ""}
                </Txt>
                <Txt variant="footnote" num style={styles.td}>
                  {x.spo2 ? `${x.spo2}%` : ""}
                </Txt>
              </View>
            ))}
          </Block>
        )}

        {r.notes.length > 0 && (
          <Block title="Notes">
            {r.notes.map((x) => (
              <Line key={x.date} label={relativeDay(x.date)} value={x.text} />
            ))}
          </Block>
        )}

        <Txt variant="footnote" tone="subtle">
          Values were entered by the user or imported from their devices. This summary is for discussion with a health professional and is not a diagnosis.
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: RADIUS.xl },
  line: { flexDirection: "row", gap: 12, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  tr: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 6, borderRadius: RADIUS.sm },
  td: { flex: 1 },
  wide: { flex: 1.6 },
});
