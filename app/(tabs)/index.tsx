import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  FlatList,
  Modal,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { COLORS, FONT, RADIUS, SHADOW, SPACING } from "../../constants/theme";
import { useStore } from "../store";

// ─────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────
interface WSet {
  id: number;
  reps: string;
  weight: string;
}
interface Exer {
  id: number;
  name: string;
  sets: WSet[];
}

const PRESETS = [
  "Bench Press",
  "Squat",
  "Deadlift",
  "Overhead Press",
  "Barbell Row",
  "Pull Up",
  "Dumbbell Curl",
  "Tricep Pushdown",
  "Leg Press",
  "Lat Pulldown",
  "Cable Fly",
  "Incline Press",
  "Romanian Deadlift",
  "Hip Thrust",
  "Lunges",
  "Lateral Raise",
  "Face Pull",
  "Chest Dip",
  "Seated Row",
  "Shrugs",
];

// ─────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────
const fmt = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

// ─────────────────────────────────────────────
//  Apple-style Activity Ring (SVG)
// ─────────────────────────────────────────────
const Ring = ({
  pct,
  color,
  size = 90,
  stroke = 10,
  label,
  value,
  unit,
}: {
  pct: number;
  color: string;
  size?: number;
  stroke?: number;
  label: string;
  value: number | string;
  unit: string;
}) => {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = Math.min(pct, 1) * circ;
  const gap = circ - dash;
  const cx = size / 2;

  // Use inline SVG via dangerouslySetInnerHTML on web
  const svgHtml = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${color}22" stroke-width="${stroke}"/>
    <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
      stroke-dasharray="${dash} ${gap}" stroke-linecap="round"
      transform="rotate(-90 ${cx} ${cx})"/>
  </svg>`;

  return (
    <View style={{ alignItems: "center", gap: 6 }}>
      <View
        style={{
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* SVG ring rendered via dangerouslySetInnerHTML */}
        <View
          style={{ position: "absolute", width: size, height: size }}
          // @ts-ignore — web only
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
        <View style={{ alignItems: "center" }}>
          <Text
            style={{
              color,
              fontSize: 14,
              fontWeight: FONT.black,
              lineHeight: 16,
            }}
          >
            {typeof value === "number" ? value.toLocaleString() : value}
          </Text>
          <Text
            style={{
              color: COLORS.subtext,
              fontSize: 8,
              fontWeight: FONT.bold,
              letterSpacing: 0.5,
            }}
          >
            {unit}
          </Text>
        </View>
      </View>
      <Text
        style={{
          color: COLORS.subtext,
          fontSize: 9,
          fontWeight: FONT.black,
          letterSpacing: 1,
        }}
      >
        {label}
      </Text>
    </View>
  );
};

// ─────────────────────────────────────────────
//  Rest Timer Modal
// ─────────────────────────────────────────────
const RestTimer = ({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) => {
  const [secs, setSecs] = useState(90);
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(90);
  const iv = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      setLeft(secs);
      setRunning(false);
    }
  }, [visible]);

  useEffect(() => {
    if (running) {
      iv.current = setInterval(() => {
        setLeft((p) => {
          if (p <= 1) {
            clearInterval(iv.current);
            setRunning(false);
            return 0;
          }
          return p - 1;
        });
      }, 1000);
    } else {
      clearInterval(iv.current);
    }
    return () => clearInterval(iv.current);
  }, [running]);

  const pct = left / secs;
  const OPTIONS = [30, 60, 90, 120, 180];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={rt.overlay}>
        <View style={rt.sheet}>
          <Text style={rt.title}>⏱ Rest Timer</Text>

          {/* Big ring */}
          <View style={rt.ringWrap}>
            <View
              style={[
                rt.ringOuter,
                { borderColor: left === 0 ? COLORS.accent : COLORS.primary },
              ]}
            >
              <Text
                style={[
                  rt.ringNum,
                  { color: left === 0 ? COLORS.accent : COLORS.primary },
                ]}
              >
                {fmt(left)}
              </Text>
              <Text style={rt.ringSub}>
                {left === 0 ? "DONE!" : "remaining"}
              </Text>
            </View>
          </View>

          {/* Preset buttons */}
          <View style={rt.presets}>
            {OPTIONS.map((o) => (
              <TouchableOpacity
                key={o}
                style={[rt.preset, secs === o && rt.presetActive]}
                onPress={() => {
                  setSecs(o);
                  setLeft(o);
                  setRunning(false);
                }}
              >
                <Text style={[rt.presetTxt, secs === o && rt.presetTxtActive]}>
                  {o}s
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Controls */}
          <View style={rt.controls}>
            <TouchableOpacity
              style={rt.ctrlBtn}
              onPress={() => {
                setLeft(secs);
                setRunning(false);
              }}
            >
              <Text style={rt.ctrlTxt}>↺ Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[rt.ctrlBtn, rt.ctrlPrimary]}
              onPress={() => setRunning((r) => !r)}
            >
              <Text style={rt.ctrlPrimaryTxt}>
                {running ? "⏸ Pause" : "▶ Start"}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={rt.closeBtn} onPress={onClose}>
            <Text style={rt.closeTxt}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const rt = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: SPACING.lg,
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    width: "100%",
    maxWidth: 360,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    ...SHADOW.card,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT.xl,
    fontWeight: FONT.black,
    marginBottom: SPACING.lg,
  },
  ringWrap: { marginBottom: SPACING.lg },
  ringOuter: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
  },
  ringNum: { fontSize: 40, fontWeight: FONT.black, letterSpacing: -1 },
  ringSub: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.bold,
    letterSpacing: 1,
  },
  presets: { flexDirection: "row", gap: SPACING.sm, marginBottom: SPACING.lg },
  preset: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  presetActive: {
    backgroundColor: COLORS.primaryDim,
    borderColor: COLORS.primary + "60",
  },
  presetTxt: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.bold,
  },
  presetTxtActive: { color: COLORS.primary },
  controls: {
    flexDirection: "row",
    gap: SPACING.md,
    marginBottom: SPACING.md,
    width: "100%",
  },
  ctrlBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ctrlPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  ctrlTxt: { color: COLORS.subtext, fontSize: FONT.md, fontWeight: FONT.bold },
  ctrlPrimaryTxt: { color: "#fff", fontSize: FONT.md, fontWeight: FONT.black },
  closeBtn: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  closeTxt: { color: COLORS.subtext, fontSize: FONT.sm, fontWeight: FONT.bold },
});

// ─────────────────────────────────────────────
//  Exercise Picker
// ─────────────────────────────────────────────
const Picker = ({
  visible,
  onSelect,
  onClose,
}: {
  visible: boolean;
  onSelect: (n: string) => void;
  onClose: () => void;
}) => {
  const [q, setQ] = useState("");
  const list = PRESETS.filter((p) => p.toLowerCase().includes(q.toLowerCase()));
  const isCustom =
    q.length > 0 && !PRESETS.some((p) => p.toLowerCase() === q.toLowerCase());

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={pk.overlay}>
        <View style={pk.sheet}>
          <View style={pk.handle} />
          <Text style={pk.title}>Add Exercise</Text>
          <View style={pk.search}>
            <Text style={pk.searchIco}>🔍</Text>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search or type name..."
              placeholderTextColor={COLORS.subtext}
              autoFocus
              style={[pk.searchIn, { outlineStyle: "none" } as any]}
            />
          </View>
          {isCustom && (
            <TouchableOpacity
              style={pk.custom}
              onPress={() => {
                onSelect(q);
                setQ("");
              }}
            >
              <Text style={pk.customIco}>＋</Text>
              <Text style={pk.customTxt}>{`Add "${q}"`}</Text>
            </TouchableOpacity>
          )}
          <FlatList
            data={list}
            keyExtractor={(i) => i}
            style={{ maxHeight: 320 }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={pk.row}
                onPress={() => {
                  onSelect(item);
                  setQ("");
                }}
              >
                <Text style={pk.rowTxt}>{item}</Text>
                <Text style={pk.rowArr}>→</Text>
              </TouchableOpacity>
            )}
          />
          <TouchableOpacity style={pk.close} onPress={onClose}>
            <Text style={pk.closeTxt}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
const pk = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: SPACING.lg,
    paddingBottom: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: "center",
    marginBottom: SPACING.md,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT.xl,
    fontWeight: FONT.black,
    marginBottom: SPACING.md,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    gap: 8,
  },
  searchIco: { fontSize: 14 },
  searchIn: {
    flex: 1,
    color: COLORS.text,
    fontSize: FONT.md,
    paddingVertical: 12,
  },
  custom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.primaryDim,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primary + "40",
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  customIco: {
    color: COLORS.primary,
    fontSize: FONT.lg,
    fontWeight: FONT.black,
  },
  customTxt: {
    color: COLORS.primary,
    fontSize: FONT.md,
    fontWeight: FONT.bold,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowTxt: { color: COLORS.text, fontSize: FONT.md, fontWeight: FONT.medium },
  rowArr: { color: COLORS.subtext, fontSize: FONT.md },
  close: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  closeTxt: { color: COLORS.subtext, fontSize: FONT.md, fontWeight: FONT.bold },
});

// ─────────────────────────────────────────────
//  Set Row
// ─────────────────────────────────────────────
const SetRow = ({
  set,
  index,
  onUpdate,
}: {
  set: WSet;
  index: number;
  onUpdate: (f: string, v: string) => void;
}) => {
  const vol =
    (parseInt(set.reps || "0") || 0) * (parseFloat(set.weight || "0") || 0);
  const ok = set.reps !== "" && set.weight !== "";
  return (
    <View style={sr.wrap}>
      <View style={[sr.badge, ok && sr.badgeOn]}>
        <Text style={[sr.badgeTxt, ok && sr.badgeTxtOn]}>{index + 1}</Text>
      </View>
      <View style={sr.inputs}>
        <View style={sr.cell}>
          <Text style={sr.lbl}>REPS</Text>
          <TextInput
            value={set.reps}
            onChangeText={(v) => onUpdate("reps", v)}
            placeholder="0"
            placeholderTextColor={COLORS.subtext}
            keyboardType="numeric"
            style={[sr.inp, { outlineStyle: "none" }] as any}
            textAlign="center"
          />
        </View>
        <View style={sr.div} />
        <View style={sr.cell}>
          <Text style={sr.lbl}>KG</Text>
          <TextInput
            value={set.weight}
            onChangeText={(v) => onUpdate("weight", v)}
            placeholder="0"
            placeholderTextColor={COLORS.subtext}
            keyboardType="numeric"
            style={[sr.inp, { outlineStyle: "none" }] as any}
            textAlign="center"
          />
        </View>
      </View>
      <View style={[sr.vol, ok && sr.volOn]}>
        <Text style={[sr.volN, ok && sr.volNOn]}>{vol > 0 ? vol : "—"}</Text>
        <Text style={sr.volL}>kg</Text>
      </View>
    </View>
  );
};
const sr = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.sm,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeOn: {
    backgroundColor: COLORS.primaryDim,
    borderColor: COLORS.primary + "60",
  },
  badgeTxt: { color: COLORS.subtext, fontSize: FONT.sm, fontWeight: FONT.bold },
  badgeTxtOn: { color: COLORS.primary },
  inputs: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.sm,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cell: { flex: 1, alignItems: "center", paddingVertical: 10 },
  lbl: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  inp: {
    color: COLORS.text,
    fontSize: FONT.lg,
    fontWeight: FONT.black,
    width: "100%",
    padding: 0,
  },
  div: { width: 1, backgroundColor: COLORS.border, marginVertical: 8 },
  vol: {
    alignItems: "center",
    minWidth: 52,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  volOn: {
    backgroundColor: COLORS.accentDim,
    borderColor: COLORS.accent + "50",
  },
  volN: { color: COLORS.subtext, fontSize: FONT.md, fontWeight: FONT.black },
  volNOn: { color: COLORS.accent },
  volL: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.bold,
    letterSpacing: 0.8,
  },
});

// ─────────────────────────────────────────────
//  Exercise Card
// ─────────────────────────────────────────────
const ExCard = ({
  ex,
  onUpdateSet,
  onAddSet,
  onRemove,
  canRemove,
}: {
  ex: Exer;
  onUpdateSet: (si: number, f: string, v: string) => void;
  onAddSet: () => void;
  onRemove: () => void;
  canRemove: boolean;
}) => {
  const vol = ex.sets.reduce(
    (a, s) =>
      a + (parseInt(s.reps || "0") || 0) * (parseFloat(s.weight || "0") || 0),
    0,
  );
  const done = ex.sets.filter((s) => s.reps !== "" && s.weight !== "").length;
  return (
    <View style={ec.wrap}>
      <View style={ec.hdr}>
        <View style={{ flex: 1 }}>
          <Text style={ec.name}>{ex.name}</Text>
          <Text style={ec.meta}>
            {done} set{done !== 1 ? "s" : ""} · {vol}kg volume
          </Text>
        </View>
        {canRemove && (
          <TouchableOpacity onPress={onRemove} style={ec.del}>
            <Text style={ec.delTxt}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={ec.cols}>
        <Text style={[ec.col, { width: 40 }]}>#</Text>
        <Text style={[ec.col, { flex: 1, textAlign: "center" }]}>
          REPS · WEIGHT
        </Text>
        <Text style={[ec.col, { width: 60, textAlign: "center" }]}>VOL</Text>
      </View>
      {ex.sets.map((s, i) => (
        <SetRow
          key={s.id}
          set={s}
          index={i}
          onUpdate={(f, v) => onUpdateSet(i, f, v)}
        />
      ))}
      <TouchableOpacity onPress={onAddSet} style={ec.add}>
        <Text style={ec.addIco}>＋</Text>
        <Text style={ec.addTxt}>Add Set</Text>
      </TouchableOpacity>
    </View>
  );
};
const ec = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  hdr: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  name: { color: COLORS.text, fontSize: FONT.lg, fontWeight: FONT.black },
  meta: { color: COLORS.subtext, fontSize: FONT.xs, marginTop: 2 },
  del: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.roseDim,
    borderWidth: 1,
    borderColor: COLORS.rose + "40",
    alignItems: "center",
    justifyContent: "center",
  },
  delTxt: { color: COLORS.rose, fontSize: 11, fontWeight: FONT.black },
  cols: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.xs,
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  col: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1.2,
  },
  add: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: SPACING.xs,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: "dashed" as any,
    borderColor: COLORS.primary + "50",
  },
  addIco: { color: COLORS.primary, fontSize: FONT.lg, fontWeight: FONT.black },
  addTxt: { color: COLORS.primary, fontSize: FONT.md, fontWeight: FONT.bold },
});

// ─────────────────────────────────────────────
//  MAIN SCREEN
// ─────────────────────────────────────────────
export default function Home() {
  const [exercises, setExercises] = useState<Exer[]>([
    { id: 1, name: "Bench Press", sets: [{ id: 1, reps: "10", weight: "60" }] },
  ]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const [workoutActive, setWorkoutActive] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<any>(null);

  // Store — only primitive selectors, NO array selectors
  const setTotalVolume = useStore((s: any) => s.setTotalVolume);
  const logToday = useStore((s: any) => s.logToday);
  const setStepsStore = useStore((s: any) => s.setSteps);
  const setCalsStore = useStore((s: any) => s.setCalories);
  const setProtStore = useStore((s: any) => s.setProtein);
  const profile = useStore((s: any) => s.profile);
  const aiTargets = useStore((s: any) => s.aiTargets);
  const storeCals = useStore((s: any) => s.calories);
  const storeProts = useStore((s: any) => s.protein);
  const storeSteps = useStore((s: any) => s.steps);
  // Select only the length and last entry volume — both are primitives
  const logLength = useStore((s: any) => s.dailyLog?.length ?? 0);
  const lastLogVol = useStore(
    (s: any) => s.dailyLog?.[s.dailyLog.length - 1]?.volume ?? 0,
  );

  const [calsVal, setCalsVal] = useState(
    storeCals > 0 ? String(storeCals) : "",
  );
  const [protVal, setProtVal] = useState(
    storeProts > 0 ? String(storeProts) : "",
  );
  const [stepsVal, setStepsVal] = useState(
    storeSteps > 0 ? String(storeSteps) : "",
  );

  // TDEE
  const w = profile?.weight ?? 82;
  const h = profile?.height ?? 187;
  const age = profile?.age ?? 25;
  const act = profile?.activityLevel ?? 1.55;
  const tdee = Math.round((10 * w + 6.25 * h - 5 * age + 5) * act);

  // Targets
  const kcalTarget = aiTargets?.kcal ?? tdee;
  const protTarget = aiTargets?.protein ?? Math.round(w * 1.8);
  const stepsTarget = aiTargets?.steps ?? 10000;

  const cals = parseInt(calsVal) || 0;
  const prot = parseInt(protVal) || 0;
  const steps = parseInt(stepsVal) || 0;

  // Streak — computed once from stable primitives, no array in deps
  const streak = useMemo(() => {
    // Access store directly — not as a hook, just a one-time read for memo
    const log = useStore.getState?.()?.dailyLog;
    if (!Array.isArray(log)) return 0;
    const rev = [...log].slice(-14).reverse();
    let c = 0;
    for (const d of rev) {
      if ((d.volume ?? 0) > 0 || (d.steps ?? 0) > 3000) c++;
      else break;
    }
    return c;
  }, [logLength, lastLogVol]); // only re-runs when log grows or last entry changes

  // Volume
  const totalVolume = exercises.reduce(
    (t, ex) =>
      t +
      ex.sets.reduce(
        (a, s) =>
          a +
          (parseInt(s.reps || "0") || 0) * (parseFloat(s.weight || "0") || 0),
        0,
      ),
    0,
  );
  const totalSets = exercises.reduce(
    (t, ex) =>
      t + ex.sets.filter((s) => s.reps !== "" && s.weight !== "").length,
    0,
  );

  // ── Workout Timer (Manual) ─────────────────

  const stopTimer = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const toggleTimer = useCallback(() => {
    if (workoutActive) {
      stopTimer();
      setWorkoutActive(false);
    } else {
      setWorkoutActive(true);
      timerRef.current = setInterval(() => setElapsed((p) => p + 1), 1000);
    }
  }, [workoutActive]);

  const resetTimer = useCallback(() => {
    stopTimer();
    setWorkoutActive(false);
    setElapsed(0);
  }, []);

  // Cleanup on unmount
  useEffect(() => () => stopTimer(), []);

  // ── Handlers ──────────────────────────────
  const addExercise = (name: string) => {
    setExercises((p) => [
      ...p,
      {
        id: Date.now(),
        name,
        sets: [{ id: Date.now() + 1, reps: "", weight: "" }],
      },
    ]);
    setPickerOpen(false);
  };
  const removeExercise = (id: number) =>
    setExercises((p) => p.filter((e) => e.id !== id));
  const addSet = (id: number) =>
    setExercises((p) =>
      p.map((e) =>
        e.id === id
          ? {
              ...e,
              sets: [...e.sets, { id: Date.now(), reps: "", weight: "" }],
            }
          : e,
      ),
    );
  const updateSet = (exId: number, si: number, f: string, v: string) =>
    setExercises((p) =>
      p.map((e) => {
        if (e.id !== exId) return e;
        const sets = [...e.sets];
        (sets[si] as any)[f] = v;
        return { ...e, sets };
      }),
    );

  const finishWorkout = () => {
    if (totalVolume === 0) {
      Alert.alert("No Data", "Complete at least one set first.");
      return;
    }
    stopTimer();
    setWorkoutActive(false);

    // Sync everything to store
    setTotalVolume(totalVolume);
    const todayCals = parseInt(calsVal) || 0;
    const todayProt = parseInt(protVal) || 0;
    const todaySteps = parseInt(stepsVal) || 0;
    setCalsStore(todayCals);
    setProtStore(todayProt);
    setStepsStore(todaySteps);

    logToday({
      volume: totalVolume,
      sets: totalSets,
      duration: elapsed,
      calories: todayCals,
      protein: todayProt,
      steps: todaySteps,
    });

    Alert.alert(
      "🔥 Workout Complete!",
      `${exercises.length} exercise${exercises.length !== 1 ? "s" : ""}\n${totalSets} sets · ${totalVolume}kg · ${fmt(elapsed)}\n✅ Synced to AI Coach & Calendar`,
      [
        {
          text: "Let's go!",
          onPress: () => {
            setElapsed(0);
            setExercises([
              {
                id: Date.now(),
                name: "Bench Press",
                sets: [{ id: Date.now() + 1, reps: "", weight: "" }],
              },
            ]);
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={s.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Header ── */}
        <View style={s.header}>
          <View>
            <Text style={s.greeting}>Good Morning 👋</Text>
            <Text style={s.name}>{profile?.name ?? "Athlete"}</Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              gap: SPACING.sm,
              alignItems: "center",
            }}
          >
            {/* Timer badge */}
            {workoutActive && (
              <View style={s.timerBadge}>
                <Text style={s.timerDot}>●</Text>
                <Text style={s.timerTxt}>{fmt(elapsed)}</Text>
              </View>
            )}
            <View style={s.streakBadge}>
              <Text style={s.streakFire}>🔥</Text>
              <Text style={s.streakNum}>{streak}</Text>
              <Text style={s.streakLbl}>day{streak !== 1 ? "s" : ""}</Text>
            </View>
          </View>
        </View>

        {/* ── AI Targets banner ── */}
        {aiTargets && (
          <View style={s.targetBanner}>
            <Text style={s.targetIco}>✦</Text>
            <Text style={s.targetTxt}>
              AI targets active · {aiTargets.kcal} kcal · {aiTargets.protein}g
              protein · {aiTargets.steps.toLocaleString()} steps
            </Text>
          </View>
        )}
        {!aiTargets && (
          <View
            style={[
              s.targetBanner,
              {
                borderColor: COLORS.amber + "40",
                backgroundColor: COLORS.amberDim,
              },
            ]}
          >
            <Text style={s.targetIco}>⚡</Text>
            <Text style={[s.targetTxt, { color: COLORS.amber }]}>
              Set your goal in Stats tab to get AI targets
            </Text>
          </View>
        )}

        {/* ── Activity Rings ── */}
        <View style={s.card}>
          <Text style={s.cardLabel}>{`TODAY'S ACTIVITY`}</Text>
          <View style={s.rings}>
            <Ring
              pct={cals / kcalTarget}
              color={COLORS.amber}
              label="CALORIES"
              value={cals}
              unit="kcal"
              size={90}
            />
            <Ring
              pct={prot / protTarget}
              color={COLORS.accent}
              label="PROTEIN"
              value={prot}
              unit="g"
              size={90}
            />
            <Ring
              pct={steps / stepsTarget}
              color={COLORS.primary}
              label="STEPS"
              value={steps}
              unit="steps"
              size={90}
            />
          </View>
        </View>

        {/* ── Log Inputs ── */}
        <Text style={s.hint}>{`Tap to log today's stats`}</Text>
        <View style={s.statsRow}>
          {[
            {
              lbl: "STEPS",
              val: stepsVal,
              set: (v: string) => {
                setStepsVal(v);
                setStepsStore(parseInt(v) || 0);
              },
              color: COLORS.primary,
            },
            {
              lbl: "CALORIES",
              val: calsVal,
              set: (v: string) => {
                setCalsVal(v);
                setCalsStore(parseInt(v) || 0);
              },
              color: COLORS.amber,
            },
            {
              lbl: "PROTEIN g",
              val: protVal,
              set: (v: string) => {
                setProtVal(v);
                setProtStore(parseInt(v) || 0);
              },
              color: COLORS.accent,
            },
          ].map((inp) => (
            <View
              key={inp.lbl}
              style={[s.statCell, { borderColor: inp.color + "40" }]}
            >
              <TextInput
                value={inp.val}
                onChangeText={inp.set}
                placeholder="0"
                placeholderTextColor={COLORS.subtext}
                keyboardType="numeric"
                textAlign="center"
                maxLength={6}
                style={
                  [
                    s.statInput,
                    { color: inp.color },
                    { outlineStyle: "none" },
                  ] as any
                }
              />
              <Text style={s.statLbl}>{inp.lbl}</Text>
              <View style={s.statBarBg}>
                <View
                  style={[
                    s.statBarFill,
                    {
                      width: `${Math.min(
                        ((parseInt(inp.val) || 0) /
                          (inp.lbl === "STEPS"
                            ? stepsTarget
                            : inp.lbl === "CALORIES"
                              ? kcalTarget
                              : protTarget)) *
                          100,
                        100,
                      )}%` as any,
                      backgroundColor: inp.color,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>

        {/* ── Volume Hero ── */}
        <View style={[s.card, s.heroCard]}>
          <View style={s.heroRow}>
            <View>
              <Text style={s.cardLabel}>SESSION VOLUME</Text>
              <Text style={s.heroNum}>{totalVolume.toLocaleString()}</Text>
              <Text style={s.heroSub}>kilograms lifted</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <Text style={s.heroSets}>{totalSets}</Text>
              <Text style={s.heroSetsLbl}>sets{"\n"}done</Text>
            </View>
          </View>

          {/* ── Manual Timer Controls ── */}
          <View style={s.timerRow}>
            <Text style={s.timerRowIco}>⏱</Text>
            <Text
              style={[s.timerRowTxt, workoutActive && { color: COLORS.rose }]}
            >
              {fmt(elapsed)}
            </Text>
            <View style={{ flexDirection: "row", gap: SPACING.sm }}>
              <TouchableOpacity
                style={[
                  s.timerCtrl,
                  {
                    backgroundColor: workoutActive
                      ? COLORS.roseDim
                      : COLORS.accentDim,
                    borderColor: workoutActive
                      ? COLORS.rose + "50"
                      : COLORS.accent + "50",
                  },
                ]}
                onPress={toggleTimer}
              >
                <Text
                  style={[
                    s.timerCtrlTxt,
                    { color: workoutActive ? COLORS.rose : COLORS.accent },
                  ]}
                >
                  {workoutActive
                    ? "⏸ Pause"
                    : elapsed > 0
                      ? "▶ Resume"
                      : "▶ Start"}
                </Text>
              </TouchableOpacity>
              {elapsed > 0 && (
                <TouchableOpacity
                  style={[
                    s.timerCtrl,
                    {
                      backgroundColor: COLORS.surface,
                      borderColor: COLORS.border,
                    },
                  ]}
                  onPress={resetTimer}
                >
                  <Text style={[s.timerCtrlTxt, { color: COLORS.subtext }]}>
                    ↺
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={s.restBtn}
                onPress={() => setRestOpen(true)}
              >
                <Text style={s.restBtnTxt}>Rest</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={s.glow} />
        </View>

        {/* ── Exercises ── */}
        <View style={s.exHdr}>
          <Text style={s.exTitle}>
            {exercises.length} Exercise{exercises.length !== 1 ? "s" : ""}
          </Text>
          <TouchableOpacity
            style={s.addExBtn}
            onPress={() => setPickerOpen(true)}
          >
            <Text style={s.addExIco}>＋</Text>
            <Text style={s.addExTxt}>Add Exercise</Text>
          </TouchableOpacity>
        </View>

        {exercises.map((ex) => (
          <ExCard
            key={ex.id}
            ex={ex}
            onUpdateSet={(si, f, v) => updateSet(ex.id, si, f, v)}
            onAddSet={() => addSet(ex.id)}
            onRemove={() => removeExercise(ex.id)}
            canRemove={exercises.length > 1}
          />
        ))}

        {/* ── Finish ── */}
        <TouchableOpacity
          style={[s.finishBtn, totalVolume === 0 && s.disabled]}
          onPress={finishWorkout}
          activeOpacity={0.85}
        >
          <Text style={{ fontSize: 18 }}>⚡</Text>
          <Text style={s.finishTxt}>Finish Workout</Text>
          {workoutActive && <Text style={s.finishTime}>{fmt(elapsed)}</Text>}
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>

      <Picker
        visible={pickerOpen}
        onSelect={addExercise}
        onClose={() => setPickerOpen(false)}
      />
      <RestTimer visible={restOpen} onClose={() => setRestOpen(false)} />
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
    marginBottom: SPACING.md,
  },
  greeting: {
    color: COLORS.subtext,
    fontSize: FONT.sm,
    fontWeight: FONT.semibold,
    letterSpacing: 0.5,
  },
  name: {
    color: COLORS.text,
    fontSize: FONT.xxl,
    fontWeight: FONT.black,
    marginTop: 2,
  },
  timerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.roseDim,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.rose + "50",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timerDot: { color: COLORS.rose, fontSize: 8 },
  timerTxt: { color: COLORS.rose, fontSize: FONT.sm, fontWeight: FONT.black },
  streakBadge: {
    backgroundColor: COLORS.amberDim,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.amber + "40",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    alignItems: "center",
  },
  streakFire: { fontSize: 16 },
  streakNum: {
    color: COLORS.amber,
    fontSize: FONT.xl,
    fontWeight: FONT.black,
    lineHeight: 26,
  },
  streakLbl: {
    color: COLORS.amber + "99",
    fontSize: FONT.xs,
    fontWeight: FONT.bold,
  },
  targetBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.violetDim,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.violet + "40",
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  targetIco: { color: COLORS.violet, fontSize: 14 },
  targetTxt: {
    color: COLORS.violet,
    fontSize: FONT.xs,
    fontWeight: FONT.semibold,
    flex: 1,
    flexWrap: "wrap",
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  cardLabel: {
    color: COLORS.subtext,
    fontSize: 10,
    fontWeight: FONT.black,
    letterSpacing: 1.5,
    marginBottom: SPACING.sm,
  },
  rings: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: SPACING.sm,
  },
  hint: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.medium,
    marginBottom: SPACING.sm,
    letterSpacing: 0.3,
  },
  statsRow: { flexDirection: "row", gap: SPACING.sm, marginBottom: SPACING.md },
  statCell: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingVertical: SPACING.sm,
    paddingHorizontal: 4,
    alignItems: "center",
    minHeight: 80,
  },
  statInput: {
    fontSize: FONT.xl,
    fontWeight: FONT.black,
    letterSpacing: -0.5,
    width: "100%",
    padding: 4,
    textAlign: "center",
  },
  statLbl: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.medium,
    letterSpacing: 0.8,
    marginTop: 2,
  },
  statBarBg: {
    width: "80%",
    height: 3,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    marginTop: 4,
    overflow: "hidden",
  },
  statBarFill: { height: "100%" as any, borderRadius: 2 },
  heroCard: {
    overflow: "hidden",
    borderColor: COLORS.primary + "30",
    ...SHADOW.primary,
  },
  heroRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  heroNum: {
    color: COLORS.text,
    fontSize: 56,
    fontWeight: FONT.black,
    letterSpacing: -2,
    lineHeight: 56,
  },
  heroSub: {
    color: COLORS.subtext,
    fontSize: FONT.sm,
    fontWeight: FONT.medium,
    marginTop: 4,
  },
  heroSets: {
    color: COLORS.primary,
    fontSize: 36,
    fontWeight: FONT.black,
    lineHeight: 40,
  },
  heroSetsLbl: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.bold,
    textAlign: "center",
    lineHeight: 15,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  timerRowIco: { fontSize: 14 },
  timerRowTxt: {
    color: COLORS.subtext,
    fontSize: FONT.md,
    fontWeight: FONT.black,
    flex: 1,
  },
  timerCtrl: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timerCtrlTxt: { fontSize: FONT.xs, fontWeight: FONT.black },
  restBtn: {
    backgroundColor: COLORS.primaryDim,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.primary + "50",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  restBtnTxt: {
    color: COLORS.primary,
    fontSize: FONT.xs,
    fontWeight: FONT.black,
  },
  glow: {
    position: "absolute",
    bottom: -30,
    left: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primaryGlow,
  },
  exHdr: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  exTitle: { color: COLORS.text, fontSize: FONT.lg, fontWeight: FONT.black },
  addExBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primaryDim,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.primary + "50",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  addExIco: {
    color: COLORS.primary,
    fontSize: FONT.md,
    fontWeight: FONT.black,
  },
  addExTxt: { color: COLORS.primary, fontSize: FONT.sm, fontWeight: FONT.bold },
  finishBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    ...SHADOW.primary,
  },
  disabled: { opacity: 0.4 },
  finishTxt: {
    color: "#fff",
    fontSize: FONT.lg,
    fontWeight: FONT.black,
    letterSpacing: 0.3,
  },
  finishTime: {
    color: "#ffffff99",
    fontSize: FONT.sm,
    fontWeight: FONT.semibold,
  },
});
