import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { aiGenerate } from "../../lib/api";
import { COLORS, FONT, RADIUS, SHADOW, SPACING } from "../../constants/theme";
import { useStore } from "../store";

const gemini = (prompt: string) =>
  aiGenerate(prompt, { json: true, temperature: 0.3, maxTokens: 256 });

// ─────────────────────────────────────────────
//  Sub-components
// ─────────────────────────────────────────────

const BMIGauge = ({ bmi, category }: { bmi: number; category: string }) => {
  const color =
    bmi < 18.5
      ? COLORS.primary
      : bmi < 25
        ? COLORS.accent
        : bmi < 30
          ? COLORS.amber
          : COLORS.rose;

  // Clamp BMI on a visual scale from 15 to 40
  const pct = Math.min(Math.max((bmi - 15) / 25, 0), 1);

  return (
    <View style={{ alignItems: "center", paddingVertical: SPACING.md }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, marginBottom: SPACING.md }}>
        <Text style={{ fontSize: 36, fontWeight: "900", color }}>
          {bmi.toFixed(1)}
        </Text>
        <Text style={{ fontSize: 14, fontWeight: "700", color: COLORS.subtext, marginBottom: 8 }}>
          {category.toUpperCase()}
        </Text>
      </View>

      <View style={{ width: "90%", position: "relative" }}>
        {/* Track Segments */}
        <View style={{ height: 12, borderRadius: 6, flexDirection: "row", overflow: "hidden" }}>
          <View style={{ flex: 3.5, backgroundColor: COLORS.primary }} />  {/* 15 to 18.5 */}
          <View style={{ flex: 6.5, backgroundColor: COLORS.accent }} />   {/* 18.5 to 25 */}
          <View style={{ flex: 5, backgroundColor: COLORS.amber }} />      {/* 25 to 30 */}
          <View style={{ flex: 10, backgroundColor: COLORS.rose }} />      {/* 30+ */}
        </View>

        {/* Marker Indicator */}
        <View style={{ position: "absolute", top: -4, left: 0, right: 0, height: 20 }}>
          <View style={{ 
            position: "absolute", 
            left: `${pct * 100}%`, 
            width: 14, 
            height: 20, 
            backgroundColor: COLORS.text, 
            borderRadius: 7, 
            marginLeft: -7,
            borderWidth: 2,
            borderColor: COLORS.surface
          }} />
        </View>

        {/* Labels */}
        <View style={{ flexDirection: "row", marginTop: 8 }}>
          <View style={{ flex: 3.5 }}><Text style={{ color: COLORS.subtext, fontSize: 10, textAlign: 'center', fontWeight: 'bold' }}>&lt;18.5</Text></View>
          <View style={{ flex: 6.5 }}><Text style={{ color: COLORS.subtext, fontSize: 10, textAlign: 'center', fontWeight: 'bold' }}>18.5–25</Text></View>
          <View style={{ flex: 5 }}><Text style={{ color: COLORS.subtext, fontSize: 10, textAlign: 'center', fontWeight: 'bold' }}>25–30</Text></View>
          <View style={{ flex: 10 }}><Text style={{ color: COLORS.subtext, fontSize: 10, textAlign: 'center', fontWeight: 'bold' }}>&gt;30</Text></View>
        </View>
      </View>
    </View>
  );
};

/** Progress bar */
const BarRow = ({
  label,
  current,
  target,
  unit,
  color,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: string;
}) => {
  const pct = target > 0 ? Math.min(current / target, 1) : 0;
  return (
    <View style={br.wrap}>
      <View style={br.row}>
        <Text style={br.lbl}>{label}</Text>
        <Text style={br.val}>
          <Text style={{ color }}>{current}</Text>
          <Text style={br.tgt}>
            {" "}
            / {target}
            {unit}
          </Text>
        </Text>
      </View>
      <View style={br.bg}>
        <View
          style={[
            br.fill,
            { width: `${pct * 100}%` as any, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
};
const br = StyleSheet.create({
  wrap: { marginBottom: SPACING.md },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  lbl: {
    color: COLORS.textMuted,
    fontSize: FONT.sm,
    fontWeight: FONT.semibold,
  },
  val: { fontSize: FONT.sm, fontWeight: FONT.black },
  tgt: { color: COLORS.subtext, fontWeight: FONT.medium },
  bg: {
    height: 6,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  fill: { height: "100%" as any, borderRadius: RADIUS.pill },
});

/** Bar chart column */
const BarCol = ({
  day,
  value,
  max,
  color,
  isToday,
}: {
  day: string;
  value: number;
  max: number;
  color: string;
  isToday: boolean;
}) => {
  const pct = max > 0 ? value / max : 0;
  const H = 80;
  return (
    <View style={bc.col}>
      <View style={[bc.wrap, { height: H }]}>
        {value > 0 ? (
          <View
            style={[
              bc.bar,
              {
                height: Math.max(pct * H, 6),
                backgroundColor: isToday ? color : color + "55",
                borderColor: isToday ? color : "transparent",
              },
            ]}
          />
        ) : (
          <View style={bc.empty} />
        )}
      </View>
      <Text style={[bc.day, isToday && { color: COLORS.text }]}>{day}</Text>
      {isToday && <View style={[bc.dot, { backgroundColor: color }]} />}
    </View>
  );
};
const bc = StyleSheet.create({
  col: { flex: 1, alignItems: "center", gap: 5 },
  wrap: { justifyContent: "flex-end", width: "80%" },
  bar: { width: "100%", borderRadius: 5, borderWidth: 1 },
  empty: {
    width: "60%",
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 4,
  },
  day: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 0.5,
  },
  dot: { width: 4, height: 4, borderRadius: 2 },
});

/** Calendar day */
const CalDay = ({
  date,
  log,
  isToday,
}: {
  date: Date;
  log: any;
  isToday: boolean;
}) => {
  const hasWorkout = (log?.volume ?? 0) > 0;
  const hasSteps = (log?.steps ?? 0) > 3000;
  const color = hasWorkout
    ? COLORS.accent
    : hasSteps
      ? COLORS.amber
      : "transparent";
  return (
    <View
      style={[
        cd.cell,
        {
          borderColor: isToday
            ? COLORS.primary
            : hasWorkout
              ? COLORS.accent + "50"
              : hasSteps
                ? COLORS.amber + "50"
                : COLORS.border,
          backgroundColor: hasWorkout
            ? COLORS.accentDim
            : hasSteps
              ? COLORS.amberDim
              : "transparent",
        },
      ]}
    >
      <Text style={[cd.num, isToday && { color: COLORS.primary }]}>
        {date.getDate()}
      </Text>
      {(hasWorkout || hasSteps) && (
        <View style={[cd.dot, { backgroundColor: color }]} />
      )}
    </View>
  );
};
const cd = StyleSheet.create({
  cell: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    margin: 2,
  },
  num: { color: COLORS.textMuted, fontSize: 11, fontWeight: FONT.semibold },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
});

/** Pill selector */
const Pills = ({
  options,
  selected,
  onSelect,
}: {
  options: { label: string; value: number }[];
  selected: number;
  onSelect: (v: number) => void;
}) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={{ marginTop: SPACING.sm }}
  >
    <View style={{ flexDirection: "row", gap: 8, paddingRight: SPACING.sm }}>
      {options.map((o) => (
        <TouchableOpacity
          key={o.value}
          onPress={() => onSelect(o.value)}
          style={[ps.chip, selected === o.value && ps.on]}
        >
          <Text style={[ps.txt, selected === o.value && ps.onTxt]}>
            {o.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  </ScrollView>
);
const ps = StyleSheet.create({
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  on: {
    backgroundColor: COLORS.primaryDim,
    borderColor: COLORS.primary + "60",
  },
  txt: { color: COLORS.subtext, fontSize: FONT.xs, fontWeight: FONT.bold },
  onTxt: { color: COLORS.primary },
});

// ─────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────
const DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const ACTIVITY_OPTIONS = [
  { label: "Sedentary", value: 1.2 },
  { label: "Light", value: 1.375 },
  { label: "Moderate", value: 1.55 },
  { label: "Active", value: 1.725 },
  { label: "Very Active", value: 1.9 },
];
type Mode = "volume" | "calories" | "protein" | "steps";
const MODE_COLORS: Record<Mode, string> = {
  volume: COLORS.primary,
  calories: COLORS.amber,
  protein: COLORS.accent,
  steps: COLORS.rose,
};

// ─────────────────────────────────────────────
//  MAIN SCREEN
// ─────────────────────────────────────────────
export default function Analytics() {
  const profile = useStore((s: any) => s.profile);
  const setProfile = useStore((s: any) => s.setProfile);
  const dailyLog = useStore((s: any) => s.dailyLog);
  const calories = useStore((s: any) => s.calories);
  const protein = useStore((s: any) => s.protein);
  const steps = useStore((s: any) => s.steps);
  const aiTargets = useStore((s: any) => s.aiTargets);
  const setAITargets = useStore((s: any) => s.setAITargets);
  const setCalories = useStore((s: any) => s.setCalories);
  const setProtein = useStore((s: any) => s.setProtein);
  const setSteps = useStore((s: any) => s.setSteps);
  const logToday = useStore((s: any) => s.logToday);

  // Inputs
  const [weightInput, setWeightInput] = useState(String(profile.weight));
  const [goalInput, setGoalInput] = useState(String(profile.goalWeight));
  const [daysInput, setDaysInput] = useState(
    String(profile.goalDeadlineDays ?? 90),
  );
  const [calsInput, setCalsInput] = useState(
    calories > 0 ? String(calories) : "",
  );
  const [protInput, setProtInput] = useState(
    protein > 0 ? String(protein) : "",
  );
  const [stepsInput, setStepsInput] = useState(steps > 0 ? String(steps) : "");
  const [chartMode, setChartMode] = useState<Mode>("volume");
  const [calMonth, setCalMonth] = useState(new Date());

  // Keep local inputs synced with profile changes from Onboarding
  useEffect(() => {
    setWeightInput(String(profile.weight));
    setGoalInput(String(profile.goalWeight));
    setDaysInput(String(profile.goalDeadlineDays));
  }, [profile.weight, profile.goalWeight, profile.goalDeadlineDays]);

  // API state
  const [bodyMetrics, setBodyMetrics] = useState<any>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [metricsError, setMetricsError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // Computed
  const bmr = Math.round(
    10 * profile.weight + 6.25 * profile.height - 5 * profile.age + 5,
  );
  const tdee = Math.round(bmr * (profile.activityLevel ?? 1.55));
  const kcalTarget = aiTargets?.kcal ?? tdee;
  const protTarget = aiTargets?.protein ?? Math.round(profile.weight * 1.8);
  const stepsTarget = aiTargets?.steps ?? 10000;
  const weightDelta = profile.weight - profile.goalWeight;

  // Weekly log slice (stable)
  const logs = useMemo(() => {
    if (!Array.isArray(dailyLog)) return [];
    return dailyLog.slice(-7);
  }, [dailyLog.length]); // eslint-disable-line

  // Sync weight input → store
  useEffect(() => {
    const w = parseFloat(weightInput);
    if (w > 0 && w < 300) setProfile({ weight: w });
  }, [weightInput]);

  const syncCals = (v: string) => {
    setCalsInput(v);
    setCalories(parseInt(v) || 0);
  };
  const syncProt = (v: string) => {
    setProtInput(v);
    setProtein(parseInt(v) || 0);
  };
  const syncSteps = (v: string) => {
    setStepsInput(v);
    setSteps(parseInt(v) || 0);
  };

  // ── Body metrics: pure maths (Mifflin-St Jeor), no network call needed ────
  const fetchBodyMetrics = () => {
    setMetricsLoading(true);
    setMetricsError("");
    if (profile.weight > 0 && profile.height > 0 && profile.age > 0) {
      const bmiVal = profile.weight / (profile.height / 100) ** 2;
      const bmiCat =
        bmiVal < 18.5
          ? "Underweight"
          : bmiVal < 25
            ? "Normal"
            : bmiVal < 30
              ? "Overweight"
              : "Obese";
      const bmrVal = Math.round(
        10 * profile.weight + 6.25 * profile.height - 5 * profile.age + 5,
      );
      const tdeeVal = Math.round(bmrVal * (profile.activityLevel ?? 1.55));
      const protG = Math.round(profile.weight * 1.8);
      const fatG = Math.round((tdeeVal * 0.25) / 9);
      const carbG = Math.round((tdeeVal - protG * 4 - fatG * 9) / 4);

      setBodyMetrics({
        bmi: { bmi: bmiVal.toFixed(1), "bmi-range": bmiCat },
        bmr: { "Mifflin St Jeor Equation-BMR": String(bmrVal) },
        tdee: {
          "Calorie Needs to lose 1 lb per week": String(
            Math.max(tdeeVal - 500, 1200),
          ),
          "macronutrients for this goal": {
            protein: `${protG}g`,
            carbohydrates: `${carbG}g`,
            fat: `${fatG}g`,
          },
        },
        isLocal: true,
      });
    }
    setMetricsLoading(false);
  };

  // Auto-fetch on mount
  useEffect(() => {
    fetchBodyMetrics();
  }, []);

  // ── AI Goal Planner ──────────────────────
  const calculateAITargets = async () => {
    const gw = parseFloat(goalInput);
    const days = parseInt(daysInput);
    if (!gw || !days) {
      setAiError("Enter goal weight and days.");
      return;
    }
    setProfile({ goalWeight: gw, goalDeadlineDays: days });
    setAiLoading(true);
    setAiError("");
    try {
      const deficit = Math.round(((profile.weight - gw) * 7700) / days);
      const targetCal = Math.max(tdee - deficit, 1200);
      const prompt = `Fitness coach AI. Return ONLY valid JSON.
Athlete: ${profile.weight}kg→${gw}kg in ${days}d. TDEE: ${tdee}. Deficit needed: ${deficit}kcal/day.
{"kcal":${targetCal},"protein":integer,"steps":integer,"deficit":${deficit},"reasoning":"2 short sentences"}`;
      let raw = await gemini(prompt);
      raw = raw.replace(/```json|```/g, "").trim();
      const s = raw.indexOf("{");
      const e = raw.lastIndexOf("}");
      if (s !== -1 && e !== -1) raw = raw.slice(s, e + 1);
      setAITargets({
        ...JSON.parse(raw),
        generatedAt: new Date().toISOString(),
      });
    } catch (e: any) {
      setAiError(`AI error: ${e?.message}`);
    }
    setAiLoading(false);
  };

  // ── Chart ────────────────────────────────
  const chartVals = logs.map((l: any) => (l[chartMode] ?? 0) as number);
  const chartMax = Math.max(...chartVals, 1);
  const chartTotal = chartVals.reduce((a: number, v: number) => a + v, 0);
  const todayDow = (new Date().getDay() + 6) % 7;

  // ── Calendar ─────────────────────────────
  const calDays = useMemo(() => {
    const y = calMonth.getFullYear(),
      m = calMonth.getMonth();
    const first = new Date(y, m, 1);
    const startDow = (first.getDay() + 6) % 7;
    const dInM = new Date(y, m + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startDow; i++) cells.push(null);
    for (let d = 1; d <= dInM; d++) cells.push(new Date(y, m, d));
    return cells;
  }, [calMonth]);

  const logMap = useMemo(() => {
    const map: Record<string, any> = {};
    if (Array.isArray(dailyLog))
      dailyLog.forEach((l: any) => {
        map[l.date] = l;
      });
    return map;
  }, [dailyLog.length]); // eslint-disable-line

  const todayStr = new Date().toISOString().split("T")[0];
  const workoutDays = calDays.filter((d) => {
    if (!d) return false;
    return (logMap[d.toISOString().split("T")[0]]?.volume ?? 0) > 0;
  }).length;

  // Extract values — works for both live API and local fallback
  const apiBMIraw = bodyMetrics?.bmi?.bmi ?? null;
  const apiBMI = apiBMIraw ? parseFloat(String(apiBMIraw)).toFixed(1) : null;
  const apiBMIcat = apiBMI
    ? parseFloat(apiBMI) < 18.5
      ? "Underweight"
      : parseFloat(apiBMI) < 25
        ? "Normal"
        : parseFloat(apiBMI) < 30
          ? "Overweight"
          : "Obese"
    : null;
  const apiBMR = bodyMetrics?.bmr?.["Mifflin St Jeor Equation-BMR"]
    ? Math.round(parseFloat(bodyMetrics.bmr["Mifflin St Jeor Equation-BMR"]))
    : null;
  const apiTDEE = bodyMetrics?.tdee?.["Calorie Needs to lose 1 lb per week"]
    ? Math.round(
        parseFloat(bodyMetrics.tdee["Calorie Needs to lose 1 lb per week"]),
      )
    : null;
  const apiMacros = bodyMetrics?.tdee?.["macronutrients for this goal"] ?? null;

  // Always show something — use local math as ultimate fallback
  const displayBMI =
    apiBMI ?? (profile.weight / (profile.height / 100) ** 2).toFixed(1);
  const displayBMR = apiBMR ?? bmr;
  const displayTDEE = apiTDEE ?? tdee;
  const displayCat =
    apiBMIcat ??
    (parseFloat(displayBMI) < 18.5
      ? "Underweight"
      : parseFloat(displayBMI) < 25
        ? "Normal"
        : parseFloat(displayBMI) < 30
          ? "Overweight"
          : "Obese");

  return (
    <SafeAreaView style={s.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={s.header}>
          <View>
            <Text style={s.sub}>THIS WEEK</Text>
            <Text style={s.title}>Performance</Text>
          </View>
          <View
            style={[
              s.chip,
              {
                backgroundColor:
                  weightDelta > 0 ? COLORS.roseDim : COLORS.accentDim,
                borderColor:
                  (weightDelta > 0 ? COLORS.rose : COLORS.accent) + "40",
              },
            ]}
          >
            <Text
              style={[
                s.chipTxt,
                { color: weightDelta > 0 ? COLORS.rose : COLORS.accent },
              ]}
            >
              {Math.abs(weightDelta).toFixed(1)}kg{" "}
              {weightDelta > 0 ? "to lose" : "gained 🎉"}
            </Text>
          </View>
        </View>

        {/* ── Body Metrics (RapidAPI) ── */}
        <View style={s.card}>
          <View style={s.cardHdr}>
            <Text style={s.cardLbl}>📊 BODY METRICS</Text>
            <TouchableOpacity
              onPress={fetchBodyMetrics}
              style={s.refreshBtn}
              disabled={metricsLoading}
            >
              {metricsLoading ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Text style={s.refreshTxt}>↻ Refresh</Text>
              )}
            </TouchableOpacity>
          </View>

          {metricsLoading && !bodyMetrics ? (
            <View style={{ alignItems: "center", padding: SPACING.lg }}>
              <ActivityIndicator color={COLORS.primary} size="large" />
              <Text
                style={{
                  color: COLORS.subtext,
                  marginTop: SPACING.sm,
                  fontSize: FONT.sm,
                }}
              >
                Fetching from RapidAPI...
              </Text>
            </View>
          ) : (
            <>
              {/* Warning if using local fallback */}
              {metricsError && (
                <View style={s.warnBox}>
                  <Text style={s.warnIco}>⚠️</Text>
                  <Text style={s.warnTxt}>{metricsError}</Text>
                </View>
              )}

              {/* BMI Gauge — always shows */}
              <BMIGauge bmi={parseFloat(displayBMI)} category={displayCat} />

              {/* Stats row */}
              <View style={s.metricsRow}>
                {[
                  {
                    lbl: "BMI",
                    val: displayBMI,
                    unit: "",
                    color: COLORS.primary,
                    src: apiBMI ? "API" : "LOCAL",
                  },
                  {
                    lbl: "BMR",
                    val: String(displayBMR),
                    unit: "kcal/day",
                    color: COLORS.amber,
                    src: apiBMR ? "API" : "LOCAL",
                  },
                  {
                    lbl: "TDEE",
                    val: String(displayTDEE),
                    unit: "kcal/day",
                    color: COLORS.accent,
                    src: apiTDEE ? "API" : "LOCAL",
                  },
                  {
                    lbl: "GOAL",
                    val: `${profile.goalWeight}`,
                    unit: "kg",
                    color: COLORS.rose,
                    src: "",
                  },
                ].map((m) => (
                  <View
                    key={m.lbl}
                    style={[s.metricCell, { borderColor: m.color + "25" }]}
                  >
                    <Text style={[s.metricVal, { color: m.color }]}>
                      {m.val}
                    </Text>
                    <Text style={s.metricUnit}>{m.unit}</Text>
                    <Text style={s.metricLbl}>{m.lbl}</Text>
                    {m.src != "" && (
                      <View
                        style={[
                          s.apiTag,
                          {
                            backgroundColor:
                              m.src === "API"
                                ? COLORS.violetDim
                                : COLORS.primaryDim,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.apiTagTxt,
                            {
                              color:
                                m.src === "API"
                                  ? COLORS.violet
                                  : COLORS.primary,
                            },
                          ]}
                        >
                          {m.src}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* Macros */}
              {(apiMacros || bodyMetrics) &&
                (() => {
                  const protG =
                    apiMacros?.protein ??
                    `${Math.round(profile.weight * 1.8)}g`;
                  const carbG =
                    apiMacros?.carbohydrates ??
                    `${Math.round((displayTDEE * 0.4) / 4)}g`;
                  const fatG =
                    apiMacros?.fat ??
                    `${Math.round((displayTDEE * 0.25) / 9)}g`;
                  return (
                    <View style={s.macrosBox}>
                      <Text style={[s.cardLbl, { marginBottom: SPACING.sm }]}>
                        RECOMMENDED MACROS {apiBMI ? "(API)" : "(LOCAL)"}
                      </Text>
                      <View style={{ flexDirection: "row", gap: SPACING.sm }}>
                        {[
                          { lbl: "PROTEIN", val: protG, color: COLORS.accent },
                          { lbl: "CARBS", val: carbG, color: COLORS.primary },
                          { lbl: "FAT", val: fatG, color: COLORS.amber },
                        ].map((m) => (
                          <View
                            key={m.lbl}
                            style={[
                              s.macroCell,
                              { borderColor: m.color + "30" },
                            ]}
                          >
                            <Text style={[s.macroVal, { color: m.color }]}>
                              {m.val}
                            </Text>
                            <Text style={s.macroLbl}>{m.lbl}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })()}
            </>
          )}

          {/* Manual inputs */}
          <Text style={[s.cardLbl, { marginTop: SPACING.md }]}>
            UPDATE STATS
          </Text>
          <View style={s.weightRow}>
            <Text style={s.weightLbl}>CURRENT WEIGHT</Text>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <TextInput
                value={weightInput}
                onChangeText={setWeightInput}
                style={[s.weightIn, { outlineStyle: "none" }] as any}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={COLORS.subtext}
              />
              <Text style={s.weightUnit}>kg</Text>
            </View>
          </View>
          <Text style={[s.cardLbl, { marginTop: SPACING.md }]}>
            ACTIVITY LEVEL
          </Text>
          <Pills
            options={ACTIVITY_OPTIONS}
            selected={profile.activityLevel}
            onSelect={(v) => {
              setProfile({ activityLevel: v });
              setTimeout(fetchBodyMetrics, 300);
            }}
          />
        </View>

        {/* ── AI Goal Planner ── */}
        <View style={s.card}>
          <View style={s.cardHdr}>
            <Text style={s.cardLbl}>✦ AI GOAL PLANNER</Text>
            {aiTargets && (
              <View style={s.activeBadge}>
                <Text style={s.activeTxt}>ACTIVE</Text>
              </View>
            )}
          </View>
          {aiTargets && (
            <View style={s.targetBox}>
              <Text style={s.targetReason}>{aiTargets.reasoning}</Text>
              <View style={s.targetRow}>
                {[
                  { lbl: "KCAL", val: aiTargets.kcal, color: COLORS.amber },
                  {
                    lbl: "PROTEIN",
                    val: `${aiTargets.protein}g`,
                    color: COLORS.accent,
                  },
                  {
                    lbl: "STEPS",
                    val: aiTargets.steps.toLocaleString(),
                    color: COLORS.primary,
                  },
                  {
                    lbl: "DEFICIT",
                    val: `-${aiTargets.deficit}`,
                    color: COLORS.rose,
                  },
                ].map((t) => (
                  <View
                    key={t.lbl}
                    style={[s.targetCell, { borderColor: t.color + "25" }]}
                  >
                    <Text style={[s.targetVal, { color: t.color }]}>
                      {t.val}
                    </Text>
                    <Text style={s.targetLbl}>{t.lbl}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          <View style={s.plannerRow}>
            <View style={s.plannerField}>
              <Text style={s.plannerLbl}>GOAL WEIGHT (kg)</Text>
              <TextInput
                value={goalInput}
                onChangeText={setGoalInput}
                style={[s.plannerIn, { outlineStyle: "none" }] as any}
                keyboardType="numeric"
                placeholder="75"
                placeholderTextColor={COLORS.subtext}
              />
            </View>
            <View style={s.plannerField}>
              <Text style={s.plannerLbl}>DAYS TO GOAL</Text>
              <TextInput
                value={daysInput}
                onChangeText={setDaysInput}
                style={[s.plannerIn, { outlineStyle: "none" }] as any}
                keyboardType="numeric"
                placeholder="90"
                placeholderTextColor={COLORS.subtext}
              />
            </View>
          </View>
          {aiError ? <Text style={s.errTxt}>{aiError}</Text> : null}
          <TouchableOpacity
            style={[s.calcBtn, aiLoading && { opacity: 0.7 }]}
            onPress={calculateAITargets}
            disabled={aiLoading}
          >
            {aiLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Text style={s.calcIco}>✦</Text>
                <Text style={s.calcTxt}>
                  {aiTargets ? "Recalculate" : "Calculate AI Targets"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Today's Progress ── */}
        <View style={s.card}>
          <Text style={s.cardLbl}>{`TODAY'S PROGRESS`}</Text>
          <BarRow
            label="Calories"
            current={calories}
            target={kcalTarget}
            unit=" kcal"
            color={COLORS.amber}
          />
          <BarRow
            label="Protein"
            current={protein}
            target={protTarget}
            unit="g"
            color={COLORS.accent}
          />
          <BarRow
            label="Steps"
            current={steps}
            target={stepsTarget}
            unit=""
            color={COLORS.primary}
          />
          <View style={s.logRow}>
            {[
              {
                lbl: "CALS",
                val: calsInput,
                fn: syncCals,
                color: COLORS.amber,
              },
              {
                lbl: "PROT",
                val: protInput,
                fn: syncProt,
                color: COLORS.accent,
              },
              {
                lbl: "STEPS",
                val: stepsInput,
                fn: syncSteps,
                color: COLORS.primary,
              },
            ].map((inp) => (
              <View
                key={inp.lbl}
                style={[s.logCell, { borderColor: inp.color + "30" }]}
              >
                <Text style={[s.logLbl, { color: inp.color }]}>{inp.lbl}</Text>
                <TextInput
                  value={inp.val}
                  onChangeText={inp.fn}
                  style={[s.logIn, { outlineStyle: "none" }] as any}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={COLORS.subtext}
                  textAlign="center"
                />
              </View>
            ))}
          </View>
        </View>

        {/* ── Weekly Glance ── */}
        <View style={s.card}>
          <View style={s.cardHdr}>
            <Text style={s.cardLbl}>📅 WEEKLY GLANCE</Text>
            <Text style={s.weekSub}>Mon — Sun</Text>
          </View>
          <View style={s.weekGrid}>
            {[
              {
                lbl: "VOLUME",
                val: logs
                  .reduce((a: number, l: any) => a + (l.volume ?? 0), 0)
                  .toLocaleString(),
                unit: "kg total",
                color: COLORS.primary,
                icon: "🏋️",
              },
              {
                lbl: "WORKOUTS",
                val: `${logs.filter((l: any) => (l.volume ?? 0) > 0).length}`,
                unit: "/ 7 days",
                color: COLORS.accent,
                icon: "⚡",
              },
              {
                lbl: "AVG CALS",
                val: `${Math.round(logs.filter((l: any) => (l.calories ?? 0) > 0).reduce((a: number, l: any) => a + (l.calories ?? 0), 0) / Math.max(logs.filter((l: any) => (l.calories ?? 0) > 0).length, 1))}`,
                unit: "kcal/day",
                color: COLORS.amber,
                icon: "🔥",
              },
              {
                lbl: "AVG STEPS",
                val: `${Math.round(logs.filter((l: any) => (l.steps ?? 0) > 0).reduce((a: number, l: any) => a + (l.steps ?? 0), 0) / Math.max(logs.filter((l: any) => (l.steps ?? 0) > 0).length, 1)).toLocaleString()}`,
                unit: "steps/day",
                color: COLORS.rose,
                icon: "👣",
              },
            ].map((st) => (
              <View
                key={st.lbl}
                style={[s.weekTile, { borderColor: st.color + "25" }]}
              >
                <Text style={s.weekTileIcon}>{st.icon}</Text>
                <Text style={[s.weekTileVal, { color: st.color }]}>
                  {st.val}
                </Text>
                <Text style={s.weekTileUnit}>{st.unit}</Text>
                <Text style={s.weekTileLbl}>{st.lbl}</Text>
              </View>
            ))}
          </View>

          {/* Mon–Sun rows */}
          <Text
            style={[
              s.cardLbl,
              { marginTop: SPACING.md, marginBottom: SPACING.sm },
            ]}
          >
            DAY BY DAY
          </Text>
          {(() => {
            const today = new Date();
            const dow = (today.getDay() + 6) % 7;
            const monday = new Date(today);
            monday.setDate(today.getDate() - dow);
            return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
              (dayName, i) => {
                const d = new Date(monday);
                d.setDate(monday.getDate() + i);
                const key = d.toISOString().split("T")[0];
                const log = logMap[key];
                const isToday = key === todayStr;
                const isFuture = d > today;
                const hasWorkout = (log?.volume ?? 0) > 0;
                const hasSteps = (log?.steps ?? 0) > 3000;
                const isRest = !isFuture && log && !hasWorkout && !hasSteps;
                const statusColor = hasWorkout
                  ? COLORS.accent
                  : hasSteps
                    ? COLORS.amber
                    : isRest
                      ? COLORS.subtext
                      : COLORS.border;
                const statusLabel = hasWorkout
                  ? "WORKOUT"
                  : hasSteps
                    ? "ACTIVE"
                    : isRest
                      ? "REST"
                      : isFuture
                        ? "UPCOMING"
                        : "—";
                return (
                  <View key={key} style={[s.dayRow, isToday && s.dayRowToday]}>
                    <View style={s.dayLeft}>
                      <Text
                        style={[
                          s.dayName,
                          isToday && { color: COLORS.primary },
                        ]}
                      >
                        {dayName}
                      </Text>
                      <Text style={s.dayDate}>{d.getDate()}</Text>
                    </View>
                    <View
                      style={[
                        s.dayStatus,
                        {
                          backgroundColor: statusColor + "18",
                          borderColor: statusColor + "40",
                        },
                      ]}
                    >
                      <Text style={[s.dayStatusTxt, { color: statusColor }]}>
                        {statusLabel}
                      </Text>
                    </View>
                    <View style={s.dayStats}>
                      {!isFuture &&
                      log &&
                      ((log.volume ?? 0) > 0 ||
                        (log.calories ?? 0) > 0 ||
                        (log.steps ?? 0) > 0) ? (
                        <>
                          {(log.volume ?? 0) > 0 && (
                            <View style={s.dayStat}>
                              <Text
                                style={[
                                  s.dayStatVal,
                                  { color: COLORS.primary },
                                ]}
                              >
                                {(log.volume ?? 0).toLocaleString()}
                              </Text>
                              <Text style={s.dayStatUnit}>kg</Text>
                            </View>
                          )}
                          {(log.calories ?? 0) > 0 && (
                            <View style={s.dayStat}>
                              <Text
                                style={[s.dayStatVal, { color: COLORS.amber }]}
                              >
                                {log.calories}
                              </Text>
                              <Text style={s.dayStatUnit}>kcal</Text>
                            </View>
                          )}
                          {(log.steps ?? 0) > 0 && (
                            <View style={s.dayStat}>
                              <Text
                                style={[s.dayStatVal, { color: COLORS.rose }]}
                              >
                                {(log.steps ?? 0).toLocaleString()}
                              </Text>
                              <Text style={s.dayStatUnit}>steps</Text>
                            </View>
                          )}
                        </>
                      ) : (
                        <Text style={s.dayEmpty}>
                          {isFuture ? "—" : "No data"}
                        </Text>
                      )}
                    </View>
                    {(log?.duration ?? 0) > 0 && (
                      <View style={s.dayDur}>
                        <Text style={s.dayDurTxt}>
                          {Math.floor((log.duration ?? 0) / 60)}m
                        </Text>
                      </View>
                    )}
                  </View>
                );
              },
            );
          })()}

          {/* Week vs targets */}
          <Text
            style={[
              s.cardLbl,
              { marginTop: SPACING.lg, marginBottom: SPACING.sm },
            ]}
          >
            WEEK VS TARGETS
          </Text>
          {[
            {
              lbl: "Calories",
              done: logs.reduce(
                (a: number, l: any) => a + (l.calories ?? 0),
                0,
              ),
              target: kcalTarget * 7,
              color: COLORS.amber,
              unit: "kcal",
            },
            {
              lbl: "Protein",
              done: logs.reduce((a: number, l: any) => a + (l.protein ?? 0), 0),
              target: protTarget * 7,
              color: COLORS.accent,
              unit: "g",
            },
            {
              lbl: "Steps",
              done: logs.reduce((a: number, l: any) => a + (l.steps ?? 0), 0),
              target: stepsTarget * 7,
              color: COLORS.primary,
              unit: "",
            },
            {
              lbl: "Workout Days",
              done: logs.filter((l: any) => (l.volume ?? 0) > 0).length,
              target: 5,
              color: COLORS.rose,
              unit: "days",
            },
          ].map((row) => {
            const pct = row.target > 0 ? Math.min(row.done / row.target, 1) : 0;
            return (
              <View key={row.lbl} style={s.weekRow}>
                <View style={s.weekRowLeft}>
                  <Text style={s.weekRowLbl}>{row.lbl}</Text>
                  <Text style={s.weekRowVal}>
                    <Text style={{ color: row.color }}>
                      {row.done.toLocaleString()}
                    </Text>
                    <Text style={s.weekRowTarget}>
                      {" "}
                      / {row.target.toLocaleString()}
                      {row.unit}
                    </Text>
                  </Text>
                </View>
                <View style={s.weekRowBarWrap}>
                  <View style={s.weekRowBarBg}>
                    <View
                      style={[
                        s.weekRowBarFill,
                        {
                          width: `${pct * 100}%` as any,
                          backgroundColor: row.color,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[s.weekRowPct, { color: row.color }]}>
                    {Math.round(pct * 100)}%
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* ── Weekly Chart ── */}
        <View style={s.card}>
          <View style={s.cardHdr}>
            <Text style={s.cardLbl}>WEEKLY OVERVIEW</Text>
            <Text style={[s.chartTotal, { color: MODE_COLORS[chartMode] }]}>
              {chartTotal.toLocaleString()}
              {chartMode === "calories"
                ? " kcal"
                : chartMode === "protein"
                  ? "g"
                  : chartMode === "steps"
                    ? " steps"
                    : " kg"}
            </Text>
          </View>
          <View style={s.modePills}>
            {(["volume", "calories", "protein", "steps"] as Mode[]).map((m) => (
              <TouchableOpacity
                key={m}
                onPress={() => setChartMode(m)}
                style={[
                  s.modePill,
                  chartMode === m && {
                    backgroundColor: MODE_COLORS[m] + "25",
                    borderColor: MODE_COLORS[m] + "60",
                  },
                ]}
              >
                <Text
                  style={[
                    s.modePillTxt,
                    chartMode === m && { color: MODE_COLORS[m] },
                  ]}
                >
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={s.chart}>
            {DAYS_SHORT.map((day, i) => (
              <BarCol
                key={day}
                day={day}
                value={chartVals[i] ?? 0}
                max={chartMax}
                color={MODE_COLORS[chartMode]}
                isToday={i === todayDow}
              />
            ))}
          </View>
        </View>

        {/* ── Streak Calendar ── */}
        <View style={s.card}>
          <View style={s.calHdr}>
            <TouchableOpacity
              onPress={() => {
                const d = new Date(calMonth);
                d.setMonth(d.getMonth() - 1);
                setCalMonth(d);
              }}
            >
              <Text style={s.calArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={s.calTitle}>
              {MONTHS[calMonth.getMonth()]} {calMonth.getFullYear()}
            </Text>
            <TouchableOpacity
              onPress={() => {
                const d = new Date(calMonth);
                d.setMonth(d.getMonth() + 1);
                setCalMonth(d);
              }}
            >
              <Text style={s.calArrow}>›</Text>
            </TouchableOpacity>
          </View>
          <View style={s.calWeekRow}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <View key={i} style={s.calWeekCell}>
                <Text style={s.calWeekTxt}>{d}</Text>
              </View>
            ))}
          </View>
          <View style={s.calGrid}>
            {calDays.map((date, i) => {
              if (!date) return <View key={`e${i}`} style={cd.cell} />;
              const key = date.toISOString().split("T")[0];
              return (
                <CalDay
                  key={key}
                  date={date}
                  log={logMap[key]}
                  isToday={key === todayStr}
                />
              );
            })}
          </View>
          <View style={s.legend}>
            {[
              { color: COLORS.accent, lbl: "Workout" },
              { color: COLORS.amber, lbl: "Active" },
              { color: COLORS.border, lbl: "Rest" },
            ].map((l) => (
              <View key={l.lbl} style={s.legendItem}>
                <View style={[s.legendDot, { backgroundColor: l.color }]} />
                <Text style={s.legendTxt}>{l.lbl}</Text>
              </View>
            ))}
            <Text style={[s.legendTxt, { marginLeft: "auto" }]}>
              {workoutDays} workouts
            </Text>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, paddingTop: SPACING.md },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: SPACING.lg,
  },
  sub: {
    color: COLORS.subtext,
    fontSize: 10,
    fontWeight: FONT.black,
    letterSpacing: 1.5,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT.xxl,
    fontWeight: FONT.black,
    marginTop: 2,
  },
  chip: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipTxt: { fontSize: FONT.xs, fontWeight: FONT.black },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  cardHdr: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACING.md,
  },
  cardLbl: {
    color: COLORS.subtext,
    fontSize: 10,
    fontWeight: FONT.black,
    letterSpacing: 1.5,
    marginBottom: SPACING.md,
  },
  errTxt: { color: COLORS.rose, fontSize: FONT.xs, marginBottom: SPACING.sm },
  warnBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.amberDim,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.amber + "40",
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  warnIco: { fontSize: 14 },
  warnTxt: { color: COLORS.amber, fontSize: FONT.xs, flex: 1, lineHeight: 18 },
  refreshBtn: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  refreshTxt: {
    color: COLORS.primary,
    fontSize: FONT.xs,
    fontWeight: FONT.black,
  },
  // Body metrics
  metricsRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  metricCell: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
    alignItems: "center",
    position: "relative",
  },
  metricVal: { fontSize: FONT.lg, fontWeight: FONT.black },
  metricUnit: { color: COLORS.subtext, fontSize: 8, fontWeight: FONT.medium },
  metricLbl: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1,
    marginTop: 2,
  },
  apiTag: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: COLORS.violetDim,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  apiTagTxt: {
    color: COLORS.violet,
    fontSize: 7,
    fontWeight: FONT.black,
    letterSpacing: 0.5,
  },
  macrosBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  macroCell: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: SPACING.sm,
    alignItems: "center",
  },
  macroVal: { fontSize: FONT.md, fontWeight: FONT.black },
  macroLbl: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1,
    marginTop: 2,
  },
  // AI Planner
  activeBadge: {
    backgroundColor: COLORS.accentDim,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.accent + "40",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activeTxt: {
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1,
  },
  targetBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.violet + "30",
  },
  targetReason: {
    color: COLORS.textMuted,
    fontSize: FONT.xs,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  targetRow: { flexDirection: "row", gap: SPACING.sm },
  targetCell: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: SPACING.sm,
    alignItems: "center",
  },
  targetVal: { fontSize: FONT.md, fontWeight: FONT.black },
  targetLbl: {
    color: COLORS.subtext,
    fontSize: 8,
    fontWeight: FONT.black,
    letterSpacing: 1,
    marginTop: 2,
  },
  plannerRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  plannerField: { flex: 1 },
  plannerLbl: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  plannerIn: {
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    fontSize: FONT.lg,
    fontWeight: FONT.black,
  },
  calcBtn: {
    backgroundColor: COLORS.violet,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  calcIco: { color: "#fff", fontSize: 14 },
  calcTxt: { color: "#fff", fontSize: FONT.md, fontWeight: FONT.black },
  // Log
  logRow: { flexDirection: "row", gap: SPACING.sm, marginTop: SPACING.sm },
  logCell: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
    alignItems: "center",
  },
  logLbl: {
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1,
    marginBottom: 4,
  },
  logIn: {
    color: COLORS.text,
    fontSize: FONT.lg,
    fontWeight: FONT.black,
    width: "100%",
    padding: 0,
    textAlign: "center",
  },
  // Weekly glance
  weekSub: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.semibold,
  },
  weekGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  weekTile: {
    width: "47%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    alignItems: "center",
    gap: 2,
  },
  weekTileIcon: { fontSize: 20, marginBottom: 4 },
  weekTileVal: {
    fontSize: FONT.xxl,
    fontWeight: FONT.black,
    letterSpacing: -0.5,
  },
  weekTileUnit: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.medium,
  },
  weekTileLbl: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1.2,
    marginTop: 2,
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.sm,
  },
  dayRowToday: {
    backgroundColor: COLORS.primaryDim + "40",
    marginHorizontal: -SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
  },
  dayLeft: { width: 36, alignItems: "center" },
  dayName: { color: COLORS.text, fontSize: FONT.xs, fontWeight: FONT.black },
  dayDate: { color: COLORS.subtext, fontSize: 10 },
  dayStatus: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 70,
    alignItems: "center",
  },
  dayStatusTxt: { fontSize: 8, fontWeight: FONT.black, letterSpacing: 0.8 },
  dayStats: {
    flex: 1,
    flexDirection: "row",
    gap: SPACING.sm,
    flexWrap: "wrap",
  },
  dayStat: { flexDirection: "row", alignItems: "baseline", gap: 2 },
  dayStatVal: { fontSize: FONT.xs, fontWeight: FONT.black },
  dayStatUnit: { color: COLORS.subtext, fontSize: 8 },
  dayEmpty: { color: COLORS.subtext, fontSize: FONT.xs },
  dayDur: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dayDurTxt: { color: COLORS.subtext, fontSize: 9, fontWeight: FONT.bold },
  weekRow: { marginBottom: SPACING.md },
  weekRowLeft: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  weekRowLbl: {
    color: COLORS.textMuted,
    fontSize: FONT.sm,
    fontWeight: FONT.semibold,
  },
  weekRowVal: { fontSize: FONT.sm, fontWeight: FONT.black },
  weekRowTarget: { color: COLORS.subtext, fontWeight: FONT.medium },
  weekRowBarWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  weekRowBarBg: {
    flex: 1,
    height: 5,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  weekRowBarFill: { height: "100%" as any, borderRadius: RADIUS.pill },
  weekRowPct: {
    fontSize: 10,
    fontWeight: FONT.black,
    minWidth: 32,
    textAlign: "right",
  },
  // Chart
  chartTotal: { fontSize: FONT.md, fontWeight: FONT.black },
  modePills: {
    flexDirection: "row",
    gap: 6,
    marginBottom: SPACING.md,
    flexWrap: "wrap",
  },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modePillTxt: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.bold,
  },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 110,
    gap: 4,
    paddingTop: SPACING.sm,
  },
  // Calendar
  calHdr: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  calArrow: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: FONT.black,
    paddingHorizontal: 8,
  },
  calTitle: { color: COLORS.text, fontSize: FONT.lg, fontWeight: FONT.black },
  calWeekRow: { flexDirection: "row", marginBottom: 4 },
  calWeekCell: { width: 42, alignItems: "center" },
  calWeekTxt: { color: COLORS.subtext, fontSize: 10, fontWeight: FONT.black },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    marginTop: SPACING.md,
    flexWrap: "wrap",
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendTxt: { color: COLORS.subtext, fontSize: FONT.xs },
  // Body stats
  weightRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  weightLbl: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.black,
    letterSpacing: 1,
  },
  weightIn: {
    color: COLORS.text,
    fontSize: FONT.xl,
    fontWeight: FONT.black,
    textAlign: "right",
    minWidth: 60,
  },
  weightUnit: {
    color: COLORS.subtext,
    fontSize: FONT.md,
    fontWeight: FONT.semibold,
  },
});
