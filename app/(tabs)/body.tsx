import { Ionicons } from "@/components/ui/Icon";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { useLayout, useTheme } from "@/hooks/use-theme";
import {
  BarChart,
  Button,
  Card,
  Cell,
  Divider,
  Field,
  Grid,
  LineChart,
  Meter,
  ScaleBar,
  Screen,
  SectionTitle,
  Segmented,
  Sheet,
  Stat,
  Txt,
} from "@/components/ui";
import { DATA, DataKey, SPACE } from "@/constants/theme";
import { formatNumber, lastNDays, relativeDay, shortDay } from "@/lib/date";
import { ACTIVITY_LEVELS, bmi, bmiCategory, bmr, computeTargets, Sex, tdee } from "@/lib/health";
import { AccountSheet, syncLine } from "@/components/account/AccountSheet";
import { dayTotals, useStore } from "@/lib/store";
import { syncNow, useSync } from "@/lib/sync";


type Metric = "kcal" | "protein" | "water" | "steps" | "sleep";
const METRICS: { value: Metric; label: string; color: DataKey; unit: string; digits?: number }[] = [
  { value: "kcal", label: "Calories", color: "calories", unit: "kcal" },
  { value: "protein", label: "Protein", color: "protein", unit: "g" },
  { value: "water", label: "Water", color: "water", unit: "L", digits: 2 },
  { value: "steps", label: "Steps", color: "steps", unit: "steps" },
  { value: "sleep", label: "Sleep", color: "sleep", unit: "h", digits: 2 },
];

export default function Body() {
  const profile = useStore((s) => s.profile);
  const targets = useStore((s) => s.targets);
  const weights = useStore((s) => s.weights);
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const updateProfile = useStore((s) => s.updateProfile);
  const setTargets = useStore((s) => s.setTargets);
  const email = useStore((s) => s.email);
  const sync = useSync();
  const demo = useStore((s) => s.demo);
  const { isWide } = useLayout();
  const [account, setAccount] = useState(false);

  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [metric, setMetric] = useState<Metric>("kcal");
  const [editProfile, setEditProfile] = useState(false);
  const [editTargets, setEditTargets] = useState(false);
  const [range, setRange] = useState<7 | 14>(7);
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

  // ── Body numbers ───────────────────────────
  const bmiValue = bmi(profile.weight, profile.height);
  const bmrValue = bmr(profile.weight, profile.height, profile.age, profile.sex);
  const maintenance = tdee(bmrValue, profile.activityLevel);
  const start = weights[0]?.kg ?? profile.weight;
  const latest = weights[weights.length - 1]?.kg ?? profile.weight;
  const totalChange = profile.goalWeight - start;
  const done = latest - start;
  const progress = Math.abs(totalChange) < 0.1 ? 1 : Math.max(0, Math.min(1, done / totalChange));
  const toGo = profile.goalWeight - latest;

  // ── Trends ─────────────────────────────────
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

  return (
    <Screen title="Body">
      <View style={{ gap: SPACE.stack }}>
        <ConnectionsLink />
        <Grid>
          {/* ── Weight ── */}
          <Cell>
            <Card>
              <SectionTitle
                title="Weight"
                detail={
                  Math.abs(toGo) < 0.1
                    ? "You’re at your goal weight"
                    : `${formatNumber(Math.abs(toGo), 1)} kg to ${toGo < 0 ? "lose" : "gain"} to reach ${formatNumber(profile.goalWeight, 1)} kg`
                }
                action={<Button label="Log weight" variant="secondary" size="sm" onPress={() => setQuick("weight")} />}
              />
              <View style={{ flexDirection: "row", gap: SPACE.xl, marginBottom: SPACE.md, flexWrap: "wrap" }}>
                <Stat value={formatNumber(latest, 1)} unit="kg" label="Now" color={DATA.weight} />
                <Stat value={formatNumber(start, 1)} unit="kg" label="Start" />
                <Stat value={formatNumber(profile.goalWeight, 1)} unit="kg" label="Goal" />
              </View>
              <Meter value={progress} max={1} color={DATA.weight} height={8} />
              <Txt variant="caption" tone="muted" num style={{ marginTop: 6, marginBottom: SPACE.md }}>
                {Math.round(progress * 100)}% of the way there
              </Txt>
              {weights.length > 1 ? (
                <LineChart points={weights.map((w) => w.kg)} color={DATA.weight} goal={profile.goalWeight} height={150} />
              ) : (
                <Txt variant="caption" tone="muted">
                  Log your weight every few days and a trend line appears here.
                </Txt>
              )}
              {weights.length > 0 && (
                <View style={{ marginTop: SPACE.md }}>
                  {[...weights].reverse().slice(0, 4).map((w, i) => (
                    <View key={w.date}>
                      {i > 0 && <Divider />}
                      <View style={styles.listRow}>
                        <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
                          {relativeDay(w.date)}
                        </Txt>
                        <Txt variant="captionStrong" num>
                          {formatNumber(w.kg, 1)} kg
                        </Txt>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </Cell>

          {/* ── Body measurements ── */}
          <Cell>
            <Card>
              <SectionTitle title="Body measurements" detail="Calculated from your height, weight, age and activity." />
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, marginBottom: SPACE.sm }}>
                <Stat value={bmiValue ? bmiValue.toFixed(1) : "—"} label="Body mass index" />
                <Txt variant="bodyStrong" tone="muted">
                  {bmiCategory(bmiValue)}
                </Txt>
              </View>
              <ScaleBar
                value={bmiValue}
                min={15}
                max={35}
                bands={[
                  { upTo: 18.5, color: "#9db4e0", label: "Under" },
                  { upTo: 25, color: "#7cc79a", label: "Healthy" },
                  { upTo: 30, color: "#f0c36b", label: "Over" },
                  { upTo: 35, color: "#ee9a8a", label: "Obese" },
                ]}
              />
              <Divider />
              <View style={{ flexDirection: "row", gap: SPACE.xl, marginTop: SPACE.md, flexWrap: "wrap" }}>
                <Stat value={formatNumber(bmrValue)} unit="kcal" label="Burned at rest" />
                <Stat value={formatNumber(maintenance)} unit="kcal" label="Maintenance" color={DATA.calories} />
              </View>
              <Txt variant="footnote" tone="subtle" style={{ marginTop: SPACE.md }}>
                BMI doesn’t account for muscle. Use it alongside your weight trend, not on its own.
              </Txt>
            </Card>
          </Cell>

          {/* ── Trends ── */}
          <Cell span={2}>
            <Card>
              <SectionTitle
                title="Trends"
                detail={
                  logged.length
                    ? `Average ${formatNumber(average, meta.digits ?? 0)} ${meta.unit} on ${logged.length} logged ${logged.length === 1 ? "day" : "days"}, target ${formatNumber(goal, meta.digits ?? 0)}`
                    : `Nothing logged in the last ${range} days`
                }
                action={isWide ? rangePicker : undefined}
              />
              <View style={{ marginBottom: SPACE.md, gap: SPACE.sm }}>
                <Segmented value={metric} onChange={setMetric} options={METRICS.map((m) => ({ value: m.value, label: m.label }))} />
                {!isWide && rangePicker}
              </View>
              <BarChart data={series} color={DATA[meta.color]} goal={goal} height={160} format={(v) => `${formatNumber(v, meta.digits ?? 0)} ${meta.unit}`} />
            </Card>
          </Cell>

          {/* ── Daily targets ── */}
          <Cell>
            <Card>
              <SectionTitle title="Daily targets" action={<Button label="Edit" variant="plain" onPress={() => setEditTargets(true)} />} />
              <View style={styles.targets}>
                <Stat value={formatNumber(targets.kcal)} unit="kcal" label="Calories" color={DATA.calories} size="metricSm" />
                <Stat value={String(targets.protein)} unit="g" label="Protein" color={DATA.protein} size="metricSm" />
                <Stat value={String(targets.carbs)} unit="g" label="Carbs" color={DATA.carbs} size="metricSm" />
                <Stat value={String(targets.fat)} unit="g" label="Fat" color={DATA.fat} size="metricSm" />
                <Stat value={formatNumber(targets.waterMl / 1000, 2)} unit="L" label="Water" color={DATA.water} size="metricSm" />
                <Stat value={formatNumber(targets.steps)} label="Steps" color={DATA.steps} size="metricSm" />
                <Stat value={String(targets.sleepHours)} unit="h" label="Sleep" color={DATA.sleep} size="metricSm" />
              </View>
            </Card>
          </Cell>

          {/* ── Profile & settings ── */}
          <Cell>
            <Card>
              <SectionTitle title="Profile" action={<Button label="Edit" variant="plain" onPress={() => setEditProfile(true)} />} />
              {[
                ["Name", profile.name],
                ["Age", `${profile.age} years`],
                ["Height", `${profile.height} cm`],
                ["Activity", ACTIVITY_LEVELS.find((a) => a.value === profile.activityLevel)?.label ?? "Active"],
                ["Goal", `${formatNumber(profile.goalWeight, 1)} kg in ${Math.round(profile.goalDays / 7)} weeks`],
              ].map(([k, v], i) => (
                <View key={k}>
                  {i > 0 && <Divider />}
                  <View style={styles.listRow}>
                    <Txt tone="muted" style={{ flex: 1 }}>
                      {k}
                    </Txt>
                    <Txt>{v}</Txt>
                  </View>
                </View>
              ))}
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
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: SPACE.xs }}>
                  <Button label="Account and settings" icon="settings-outline" variant="secondary" size="sm" onPress={() => setAccount(true)} />
                  {!demo && <Button label="Sync now" icon="sync" variant="plain" size="sm" onPress={() => void syncNow("full")} loading={sync.phase === "syncing"} />}
                </View>
              </View>
            </Card>
          </Cell>
        </Grid>
      </View>

      <QuickLog kind={quick} onClose={() => setQuick(null)} />
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
      {editProfile && <ProfileSheet onClose={() => setEditProfile(false)} onSave={updateProfile} />}
      {editTargets && <TargetsSheet onClose={() => setEditTargets(false)} onSave={setTargets} />}
    </Screen>
  );
}

function ProfileSheet({ onClose, onSave }: { onClose: () => void; onSave: (p: Partial<ReturnType<typeof useStore.getState>["profile"]>) => void }) {
  const p = useStore((s) => s.profile);
  const [f, setF] = useState({
    name: p.name,
    sex: p.sex,
    age: String(p.age),
    height: String(p.height),
    goalWeight: String(p.goalWeight),
    weeks: String(Math.round(p.goalDays / 7)),
    activityLevel: p.activityLevel,
  });
  const n = (s: string) => parseFloat(s.replace(",", ".")) || 0;
  const valid = f.name.trim() && n(f.age) >= 13 && n(f.height) >= 120 && n(f.goalWeight) >= 30 && n(f.weeks) >= 1;
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Edit profile"
      footer={
        <Button
          label="Save and update targets"
          full
          size="lg"
          disabled={!valid}
          onPress={() => {
            onSave({
              name: f.name.trim(),
              sex: f.sex as Sex,
              age: Math.round(n(f.age)),
              height: n(f.height),
              goalWeight: n(f.goalWeight),
              goalDays: Math.round(n(f.weeks) * 7),
              activityLevel: f.activityLevel,
            });
            onClose();
          }}
        />
      }
    >
      <Field label="Name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
      <Segmented value={f.sex} onChange={(v) => setF({ ...f, sex: v })} options={[{ value: "male", label: "Male" }, { value: "female", label: "Female" }]} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="Age" unit="years" keyboardType="number-pad" value={f.age} onChangeText={(v) => setF({ ...f, age: v })} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Height" unit="cm" keyboardType="decimal-pad" value={f.height} onChangeText={(v) => setF({ ...f, height: v })} />
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="Goal weight" unit="kg" keyboardType="decimal-pad" value={f.goalWeight} onChangeText={(v) => setF({ ...f, goalWeight: v })} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Timeline" unit="weeks" keyboardType="number-pad" value={f.weeks} onChangeText={(v) => setF({ ...f, weeks: v })} />
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Txt variant="captionStrong" tone="muted">
          Activity
        </Txt>
        <Segmented value={f.activityLevel} onChange={(v) => setF({ ...f, activityLevel: v })} options={ACTIVITY_LEVELS.map((a) => ({ value: a.value, label: a.label }))} />
      </View>
    </Sheet>
  );
}

function TargetsSheet({ onClose, onSave }: { onClose: () => void; onSave: (t: Partial<ReturnType<typeof useStore.getState>["targets"]>) => void }) {
  const t = useStore((s) => s.targets);
  const profile = useStore((s) => s.profile);
  const [f, setF] = useState({
    kcal: String(t.kcal),
    protein: String(t.protein),
    carbs: String(t.carbs),
    fat: String(t.fat),
    waterMl: String(t.waterMl),
    steps: String(t.steps),
    sleepHours: String(t.sleepHours),
  });
  const fields: { k: keyof typeof f; label: string; unit: string }[] = [
    { k: "kcal", label: "Calories", unit: "kcal" },
    { k: "protein", label: "Protein", unit: "g" },
    { k: "carbs", label: "Carbs", unit: "g" },
    { k: "fat", label: "Fat", unit: "g" },
    { k: "waterMl", label: "Water", unit: "ml" },
    { k: "steps", label: "Steps", unit: "steps" },
    { k: "sleepHours", label: "Sleep", unit: "h" },
  ];
  const reset = () => {
    const r = computeTargets(profile);
    setF({
      kcal: String(r.kcal),
      protein: String(r.protein),
      carbs: String(r.carbs),
      fat: String(r.fat),
      waterMl: String(r.waterMl),
      steps: String(r.steps),
      sleepHours: String(r.sleepHours),
    });
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Daily targets"
      footer={
        <>
          <Button
            label="Save targets"
            full
            size="lg"
            onPress={() => {
              const out: Record<string, number> = {};
              for (const { k } of fields) {
                const v = parseFloat(f[k]);
                if (Number.isFinite(v) && v > 0) out[k] = v;
              }
              onSave(out);
              onClose();
            }}
          />
          <Button label="Use recommended values" variant="plain" onPress={reset} style={{ alignSelf: "center" }} />
        </>
      }
    >
      <View style={styles.targetGrid}>
        {fields.map(({ k, label, unit }) => (
          <View key={k} style={{ flexBasis: "46%", flexGrow: 1 }}>
            <Field label={label} unit={unit} keyboardType="decimal-pad" value={f[k]} onChangeText={(v) => setF({ ...f, [k]: v })} />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  listRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 12 },
  targets: { flexDirection: "row", flexWrap: "wrap", rowGap: SPACE.lg, columnGap: SPACE.xl },
  targetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});

/** Entry to Connections (on phones it isn't in the tab bar). */
function ConnectionsLink() {
  const { c } = useTheme();
  const lastImport = useStore((s) => s.lastImport);
  return (
    <Pressable
      onPress={() => router.navigate("/connections")}
      accessibilityRole="button"
      accessibilityLabel="Open Connections"
      style={({ pressed }) => [linkStyles.row, { backgroundColor: c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <View style={[linkStyles.icon, { backgroundColor: c.canvas }]}>
        <Ionicons name="git-network-outline" size={20} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong">Connections</Txt>
        <Txt variant="caption" tone="muted" numberOfLines={1}>
          {lastImport ? `${lastImport.source} imported, food databases and AI active` : "Samsung Health, Apple Health, food databases, backups"}
        </Txt>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
    </Pressable>
  );
}

const linkStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
