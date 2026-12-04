// The cards on Body: weight, body measurements, a two-week trend, daily
// targets and the profile.
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { syncLine } from "@/components/account/AccountSheet";
import { BarChart, Button, Card, Divided, Divider, LineChart, Meter, Row, ScaleBar, SectionTitle, Segmented, Stat, Txt } from "@/components/ui";
import { DATA, DataKey, SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { formatNumber, lastNDays, relativeDay, shortDay } from "@/lib/date";
import { ACTIVITY_LEVELS, bmi, bmiCategory, bmr, tdee } from "@/lib/health";
import { dayTotals, useStore } from "@/lib/store";
import { weightTrend } from "@/lib/trend";
import { useWeightUnit } from "@/lib/units";
import { syncNow, useSync } from "@/lib/sync";
import { ProfileSheet, TargetsSheet } from "./Sheets";

/** A label on the left, its value on the right. */
function ListRow({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <Row gap={12} style={styles.listRow}>
      <Txt variant={small ? "caption" : "body"} tone="muted" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt variant={small ? "captionStrong" : "body"} num={small}>
        {value}
      </Txt>
    </Row>
  );
}

export function WeightCard({ onLog }: { onLog: () => void }) {
  const profile = useStore((s) => s.profile);
  const weights = useStore((s) => s.weights);
  const start = weights[0]?.kg ?? profile.weight;
  const latest = weights[weights.length - 1]?.kg ?? profile.weight;
  const total = profile.goalWeight - start;
  const progress = Math.abs(total) < 0.1 ? 1 : Math.max(0, Math.min(1, (latest - start) / total));
  const toGo = profile.goalWeight - latest;
  const u = useWeightUnit();
  // The smoothed trend (lib/trend): what the scale says once daily water swings are taken out.
  const trend = useMemo(() => weightTrend(weights), [weights]);
  const trendNow = trend[trend.length - 1]?.trend;

  return (
    <Card>
      <SectionTitle
        title="Weight"
        detail={
          Math.abs(toGo) < 0.1
            ? "You’re at your goal weight"
            : `${u.fmt(Math.abs(toGo))} to ${toGo < 0 ? "lose" : "gain"} to reach ${u.fmt(profile.goalWeight)}`
        }
        action={<Button label="Log weight" variant="secondary" size="sm" onPress={onLog} />}
      />
      <Row gap={SPACE.xl} wrap style={{ marginBottom: SPACE.md }}>
        <Stat value={formatNumber(u.show(latest), 1)} unit={u.unit} label="Now" color={DATA.weight} />
        {trend.length > 2 && trendNow !== undefined && <Stat value={formatNumber(u.show(trendNow), 1)} unit={u.unit} label="Trend" />}
        <Stat value={formatNumber(u.show(start), 1)} unit={u.unit} label="Start" />
        <Stat value={formatNumber(u.show(profile.goalWeight), 1)} unit={u.unit} label="Goal" />
      </Row>
      <Meter value={progress} max={1} color={DATA.weight} height={8} />
      <Txt variant="caption" tone="muted" num style={{ marginTop: 6, marginBottom: SPACE.md }}>
        {Math.round(progress * 100)}% of the way there
      </Txt>
      {weights.length > 1 ? (
        <>
          <LineChart points={trend.map((t) => u.show(t.trend))} color={DATA.weight} goal={u.show(profile.goalWeight)} height={150} />
          <Txt variant="footnote" tone="muted" style={{ marginTop: 4 }}>
            The line is your trend weight: daily weigh-ins swing with water and salt, the trend shows the real direction.
          </Txt>
        </>
      ) : (
        <Txt variant="caption" tone="muted">
          Log your weight every few days and a trend line appears here.
        </Txt>
      )}
      {weights.length > 0 && (
        <View style={{ marginTop: SPACE.md }}>
          <Divided>
            {[...weights]
              .reverse()
              .slice(0, 4)
              .map((w) => (
                <ListRow key={w.date} small label={relativeDay(w.date)} value={u.fmt(w.kg)} />
              ))}
          </Divided>
        </View>
      )}
    </Card>
  );
}

const BMI_BANDS = [
  { upTo: 18.5, color: "#9db4e0", label: "Under" },
  { upTo: 25, color: "#7cc79a", label: "Healthy" },
  { upTo: 30, color: "#f0c36b", label: "Over" },
  { upTo: 35, color: "#ee9a8a", label: "Obese" },
];

export function MeasurementsCard() {
  const p = useStore((s) => s.profile);
  const bmiValue = bmi(p.weight, p.height);
  const rest = bmr(p.weight, p.height, p.age, p.sex);
  return (
    <Card>
      <SectionTitle title="Body measurements" detail="Calculated from your height, weight, age and activity." />
      <Row gap={10} align="baseline" style={{ marginBottom: SPACE.sm }}>
        <Stat value={bmiValue ? bmiValue.toFixed(1) : "—"} label="Body mass index" />
        <Txt variant="bodyStrong" tone="muted">
          {bmiCategory(bmiValue)}
        </Txt>
      </Row>
      <ScaleBar value={bmiValue} min={15} max={35} bands={BMI_BANDS} />
      <Divider />
      <Row gap={SPACE.xl} wrap style={{ marginTop: SPACE.md }}>
        <Stat value={formatNumber(rest)} unit="kcal" label="Burned at rest" />
        <Stat value={formatNumber(tdee(rest, p.activityLevel))} unit="kcal" label="Maintenance" color={DATA.calories} />
      </Row>
      <Txt variant="footnote" tone="subtle" style={{ marginTop: SPACE.md }}>
        BMI doesn’t account for muscle. Use it alongside your weight trend, not on its own.
      </Txt>
    </Card>
  );
}

type Metric = "kcal" | "protein" | "water" | "steps" | "sleep";
const METRICS: { value: Metric; label: string; color: DataKey; unit: string; digits?: number }[] = [
  { value: "kcal", label: "Calories", color: "calories", unit: "kcal" },
  { value: "protein", label: "Protein", color: "protein", unit: "g" },
  { value: "water", label: "Water", color: "water", unit: "L", digits: 2 },
  { value: "steps", label: "Steps", color: "steps", unit: "steps" },
  { value: "sleep", label: "Sleep", color: "sleep", unit: "h", digits: 2 },
];

/** One metric over the last 7 or 14 days. Trends has the longer view. */
export function RecentCard() {
  const targets = useStore((s) => s.targets);
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const { isWide } = useLayout();
  const [metric, setMetric] = useState<Metric>("kcal");
  const [range, setRange] = useState<7 | 14>(7);

  const keys = useMemo(() => lastNDays(range), [range]);
  const meta = METRICS.find((m) => m.value === metric)!;
  const series = useMemo(
    () =>
      keys.map((k) => {
        const t = dayTotals(meals.filter((x) => x.date === k));
        const d = days[k] ?? {};
        const value = { kcal: t.kcal, protein: t.protein, water: (d.waterMl ?? 0) / 1000, steps: d.steps ?? 0, sleep: d.sleepHours ?? 0 }[metric];
        return { key: k, label: shortDay(k), value };
      }),
    [keys, meals, days, metric],
  );
  const goal = { kcal: targets.kcal, protein: targets.protein, water: targets.waterMl / 1000, steps: targets.steps, sleep: targets.sleepHours }[metric];
  const logged = series.filter((d) => d.value > 0);
  const average = logged.length ? logged.reduce((a, d) => a + d.value, 0) / logged.length : 0;
  const fmt = (v: number) => formatNumber(v, meta.digits ?? 0);

  const rangePicker = (
    <Segmented
      value={range}
      onChange={setRange}
      options={[
        { value: 7, label: "7 days" },
        { value: 14, label: "14 days" },
      ]}
    />
  );

  return (
    <Card>
      <SectionTitle
        title="Trends"
        detail={
          logged.length
            ? `Average ${fmt(average)} ${meta.unit} on ${logged.length} logged ${logged.length === 1 ? "day" : "days"}, target ${fmt(goal)}`
            : `Nothing logged in the last ${range} days`
        }
        action={isWide ? rangePicker : undefined}
      />
      <View style={{ marginBottom: SPACE.md, gap: SPACE.sm }}>
        <Segmented value={metric} onChange={setMetric} options={METRICS.map((m) => ({ value: m.value, label: m.label }))} />
        {!isWide && rangePicker}
      </View>
      <BarChart data={series} color={DATA[meta.color]} goal={goal} height={160} format={(v) => `${fmt(v)} ${meta.unit}`} />
    </Card>
  );
}

export function TargetsCard() {
  const t = useStore((s) => s.targets);
  const [editing, setEditing] = useState(false);
  return (
    <Card>
      <SectionTitle title="Daily targets" action={<Button label="Edit" variant="plain" onPress={() => setEditing(true)} />} />
      <View style={styles.targets}>
        <Stat value={formatNumber(t.kcal)} unit="kcal" label="Calories" color={DATA.calories} size="metricSm" />
        <Stat value={String(t.protein)} unit="g" label="Protein" color={DATA.protein} size="metricSm" />
        <Stat value={String(t.carbs)} unit="g" label="Carbs" color={DATA.carbs} size="metricSm" />
        <Stat value={String(t.fat)} unit="g" label="Fat" color={DATA.fat} size="metricSm" />
        <Stat value={formatNumber(t.waterMl / 1000, 2)} unit="L" label="Water" color={DATA.water} size="metricSm" />
        <Stat value={formatNumber(t.steps)} label="Steps" color={DATA.steps} size="metricSm" />
        <Stat value={String(t.sleepHours)} unit="h" label="Sleep" color={DATA.sleep} size="metricSm" />
      </View>
      {editing && <TargetsSheet onClose={() => setEditing(false)} />}
    </Card>
  );
}

export function ProfileCard({ onAccount }: { onAccount: () => void }) {
  const p = useStore((s) => s.profile);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const email = useStore((s) => s.email);
  const demo = useStore((s) => s.demo);
  const sync = useSync();
  const [editing, setEditing] = useState(false);
  const u = useWeightUnit();

  const rows: [string, string][] = [
    ["Name", p.name],
    ["Age", `${p.age} years`],
    ["Height", `${p.height} cm`],
    ["Activity", ACTIVITY_LEVELS.find((a) => a.value === p.activityLevel)?.label ?? "Active"],
    ["Goal", `${u.fmt(p.goalWeight)} in ${Math.round(p.goalDays / 7)} weeks`],
  ];

  return (
    <Card>
      <SectionTitle title="Profile" action={<Button label="Edit" variant="plain" onPress={() => setEditing(true)} />} />
      <Divided>
        {rows.map(([k, v]) => (
          <ListRow key={k} label={k} value={v} />
        ))}
      </Divided>
      <View style={{ gap: 6, marginTop: SPACE.lg }}>
        <Txt variant="captionStrong" tone="muted">
          Appearance
        </Txt>
        <Segmented
          value={settings.appearance}
          onChange={(v) => setSettings({ appearance: v })}
          options={[
            { value: "system", label: "Automatic" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </View>
      <View style={{ marginTop: SPACE.lg, gap: 4 }}>
        <Txt variant="bodyStrong">{email}</Txt>
        <Txt variant="caption" tone={sync.phase === "error" ? "danger" : "muted"} accessibilityLiveRegion="polite">
          {demo ? "Sample data on this device only." : syncLine(sync.phase, sync.lastSyncedAt, sync.error)}
        </Txt>
        <Row gap={8} wrap style={{ marginTop: SPACE.xs }}>
          <Button label="Account and settings" icon="settings-outline" variant="secondary" size="sm" onPress={onAccount} />
          {!demo && <Button label="Sync now" icon="sync" variant="plain" size="sm" onPress={() => void syncNow("full")} loading={sync.phase === "syncing"} />}
        </Row>
      </View>
      {editing && <ProfileSheet onClose={() => setEditing(false)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  listRow: { paddingVertical: 10 },
  targets: { flexDirection: "row", flexWrap: "wrap", rowGap: SPACE.lg, columnGap: SPACE.xl },
});
