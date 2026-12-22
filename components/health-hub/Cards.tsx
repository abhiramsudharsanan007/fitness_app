// The health hub's cards (Progress → Health, and some on Today): readiness,
// vitals, medicines, fasting, sleep consistency, Medical ID, alerts and
// "what affects what". Numbers come from lib/wellness and lib/health-hub.
import { Href, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useShallow } from "zustand/react/shallow";

import { Button, Card, EmptyState, IconBadge, LineChart, Meter, Segmented, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, relativeDay, todayKey } from "@/lib/date";
import { bpCategory, glucoseCategory } from "@/lib/health-hub";
import { DayLog, useStore } from "@/lib/store";
import { alerts, findings, readiness, sleepStats } from "@/lib/wellness";
import { MedicalIdSheet, MedsSheet, VitalsSheet } from "./Sheets";

export const TONE = { good: "#5cc6ae", watch: "#f0b44c", high: "#ee7a7f", info: "#8f9cf0" } as const;
export const HEART = "#ef8ba6";

export function Head({ icon, color, title, sub, action }: { icon: Parameters<typeof IconBadge>[0]["icon"]; color: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.head}>
      <IconBadge icon={icon} color={color} tinted />
      <View style={{ flex: 1 }}>
        <Txt variant="tagline">{title}</Txt>
        {sub ? (
          <Txt variant="caption" tone="muted">
            {sub}
          </Txt>
        ) : null}
      </View>
      {action}
    </View>
  );
}

// Darker text for the same tones on light backgrounds (4.5:1 contrast).
const TONE_TEXT_LIGHT = { good: "#17695a", watch: "#7d5200", high: "#a8323a", info: "#4450b0" } as const;

export function Tag({ label, tone }: { label: string; tone: keyof typeof TONE }) {
  const { scheme } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: `${TONE[tone]}26` }]}>
      <Txt variant="footnote" color={scheme === "dark" ? TONE[tone] : TONE_TEXT_LIGHT[tone]}>
        {label}
      </Txt>
    </View>
  );
}

// ── Readiness ─────────────────────────────────

const BAND_COLOR = { push: "#5cc6ae", steady: "#7ea4f7", easy: "#f49a6c" } as const;

export function ReadinessCard({ onCheckIn, compact }: { onCheckIn?: () => void; compact?: boolean }) {
  const { c } = useTheme();
  const today = todayKey();
  const { days, workouts, targets } = useStore(useShallow((s) => ({ days: s.days, workouts: s.workouts, targets: s.targets })));
  const r = useMemo(() => readiness(today, days, workouts, targets), [today, days, workouts, targets]);
  if (compact && r)
    return (
      <Card style={{ flexGrow: 1 }}>
        <Pressable
          onPress={() => router.navigate("/trends?view=health" as Href)}
          accessibilityRole="link"
          accessibilityLabel={`Readiness ${r.score} out of 100: ${r.title}. ${r.advice}`}
          style={({ pressed }) => [styles.readRow, pressed && { opacity: 0.8 }]}
        >
          <View style={[styles.score, { borderColor: BAND_COLOR[r.band] }]}>
            <Txt variant="metric" num>
              {r.score}
            </Txt>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" tone="muted">
              Readiness
            </Txt>
            <Txt variant="bodyStrong">{r.title}</Txt>
            <Txt variant="caption" tone="muted" numberOfLines={2}>
              {r.advice}
            </Txt>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
        </Pressable>
      </Card>
    );
  return (
    <Card style={{ flexGrow: 1 }}>
      <Head icon="flash" color={r ? BAND_COLOR[r.band] : DATA.sleep} title="Readiness" sub={r ? "An estimate from today’s check-in and recent workout logs." : "Log last night’s sleep to see an estimate."} />
      {r ? (
        <View style={{ gap: SPACE.md }}>
          <View style={styles.readRow} accessible accessibilityLabel={`Readiness ${r.score} out of 100: ${r.title}`}>
            <View style={[styles.score, { borderColor: BAND_COLOR[r.band] }]}>
              <Txt variant="metric" num>
                {r.score}
              </Txt>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Txt variant="bodyStrong">{r.title}</Txt>
              <Meter value={r.score} max={100} color={BAND_COLOR[r.band]} height={6} />
            </View>
          </View>
          <View style={{ gap: SPACE.xs }}>
            <Txt variant="bodyStrong">What to do today</Txt>
            <Txt variant="caption" tone="muted">{r.advice}</Txt>
          </View>
          <Txt variant="bodyStrong">What went into the score</Txt>
          <View style={styles.factors}>
            {r.factors.map((f) => (
              <View key={f.key} style={[styles.factor, { backgroundColor: c.raised, width: "100%" }]}>
                <Ionicons name={f.good ? "checkmark-circle" : "alert-circle"} size={13} color={f.good ? TONE.good : TONE.watch} />
                <View style={{ flex: 1 }}>
                  <Txt variant="captionStrong">{f.name}</Txt>
                  <Txt variant="footnote" tone="muted">{f.label}</Txt>
                </View>
                <Txt variant="captionStrong" num>{f.max ? `${Math.round(f.points)} / ${f.max}` : f.points}</Txt>
              </View>
            ))}
          </View>
          {r.missing.length > 0 && (
            <Txt variant="caption" tone="muted">Partial check-in. The score uses neutral values until you log {r.missing.map((name) => name.toLowerCase()).join(", ")}.</Txt>
          )}
          {onCheckIn && <Button label="Update check-in" icon="sunny" variant="secondary" size="sm" onPress={onCheckIn} />}
        </View>
      ) : (
        onCheckIn && <Button label="Check in" icon="sunny" variant="secondary" size="sm" onPress={onCheckIn} />
      )}
    </Card>
  );
}

// ── Vitals ────────────────────────────────────

function latest(days: Record<string, DayLog>, pick: (d: DayLog) => boolean) {
  const keys = Object.keys(days).filter((k) => pick(days[k])).sort();
  const k = keys[keys.length - 1];
  return k ? { date: k, day: days[k] } : null;
}

export function Vital({ label, value, unit, date, tag }: { label: string; value?: string; unit: string; date?: string; tag?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[styles.vital, { backgroundColor: c.raised }]}>
      <Txt variant="footnote" tone="muted">
        {label}
      </Txt>
      <Txt variant="metricSm" num>
        {value ?? "–"}
        {value ? (
          <Txt variant="caption" tone="muted">
            {" "}
            {unit}
          </Txt>
        ) : null}
      </Txt>
      {tag}
      {date ? (
        <Txt variant="footnote" tone="subtle">
          {relativeDay(date)}
        </Txt>
      ) : null}
    </View>
  );
}

export function VitalsCard() {
  const days = useStore((s) => s.days);
  const [open, setOpen] = useState(false);
  const bp = latest(days, (d) => !!d.bpSys);
  const hr = latest(days, (d) => !!d.restingHr);
  const gl = latest(days, (d) => !!d.glucose);
  const ox = latest(days, (d) => !!d.spo2);
  const bpSeries = Object.keys(days)
    .filter((k) => days[k].bpSys)
    .sort()
    .slice(-30)
    .map((k) => days[k].bpSys!);
  const bpc = bp ? bpCategory(bp.day.bpSys!, bp.day.bpDia!) : null;
  const glc = gl ? glucoseCategory(gl.day.glucose!, gl.day.glucoseWhen) : null;
  return (
    <Card>
      <Head icon="heart" color={HEART} title="Vitals" sub="Blood pressure, heart rate, glucose and oxygen from your own devices." action={<Button label="Log" accessibilityLabel="Log vitals" size="sm" variant="secondary" onPress={() => setOpen(true)} />} />
      <View style={styles.vitals}>
        <Vital label="Blood pressure" value={bp ? `${bp.day.bpSys}/${bp.day.bpDia}` : undefined} unit="mmHg" date={bp?.date} tag={bpc && <Tag label={bpc.label} tone={bpc.tone} />} />
        <Vital label="Resting heart rate" value={hr ? String(hr.day.restingHr) : undefined} unit="bpm" date={hr?.date} />
        <Vital label="Glucose" value={gl ? String(gl.day.glucose) : undefined} unit="mg/dL" date={gl?.date} tag={glc && <Tag label={glc.label} tone={glc.tone} />} />
        <Vital label="Blood oxygen" value={ox ? String(ox.day.spo2) : undefined} unit="%" date={ox?.date} tag={ox && <Tag label={ox.day.spo2! >= 95 ? "Normal" : ox.day.spo2! >= 92 ? "A little low" : "Low"} tone={ox.day.spo2! >= 95 ? "good" : ox.day.spo2! >= 92 ? "watch" : "high"} />} />
      </View>
      {bpSeries.length >= 3 && (
        <View style={{ marginTop: SPACE.md, gap: 4 }}>
          <Txt variant="footnote" tone="muted">
            Blood pressure, top number, last {bpSeries.length} readings
          </Txt>
          <LineChart points={bpSeries} color={HEART} goal={120} height={110} />
        </View>
      )}
      <Txt variant="footnote" tone="subtle" style={{ marginTop: SPACE.sm }}>
        Labels follow common guidelines and aren’t a diagnosis.
      </Txt>
      <VitalsSheet visible={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

// ── Medicines ─────────────────────────────────

export function MedsCard({ compact }: { compact?: boolean }) {
  const { c } = useTheme();
  const today = todayKey();
  const meds = useStore((s) => s.health.meds);
  const taken = useStore((s) => s.days[today]?.meds);
  const updateDay = useStore((s) => s.updateDay);
  const [manage, setManage] = useState(false);
  const done = meds.filter((m) => taken?.includes(m.id)).length;
  const toggle = (id: string) => {
    const set = new Set(taken ?? []);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    updateDay(today, { meds: set.size ? [...set] : undefined });
  };
  return (
    <Card style={{ flexGrow: 1 }}>
      <Head
        icon="medkit"
        color="#7ea4f7"
        title="Medicines"
        sub={meds.length ? `${done} of ${meds.length} taken today` : "Tick off medicines and supplements each day."}
        action={<Button label={meds.length ? "Edit" : "Add"} size="sm" variant="secondary" onPress={() => setManage(true)} />}
      />
      {meds.length > 0 && (
        <View style={{ gap: 6 }}>
          {(compact ? meds.slice(0, 4) : meds).map((m) => {
            const on = !!taken?.includes(m.id);
            return (
              <Pressable
                key={m.id}
                onPress={() => toggle(m.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }} aria-checked={on}
                accessibilityLabel={`${m.name}${m.dose ? `, ${m.dose}` : ""}`}
                style={({ pressed }) => [styles.medRow, { backgroundColor: c.raised }, pressed && { transform: [{ scale: 0.98 }] }]}
              >
                <View style={[styles.box, on ? { backgroundColor: c.primary, borderColor: c.primary } : { borderColor: c.inkSubtle }]}>{on && <Ionicons name="checkmark" size={14} color={c.onPrimary} />}</View>
                <View style={{ flex: 1 }}>
                  <Txt variant="body" style={on ? { opacity: 0.6 } : undefined}>
                    {m.name}
                  </Txt>
                  {(m.dose || m.when) && (
                    <Txt variant="footnote" tone="muted">
                      {[m.dose, m.when].filter(Boolean).join(", ")}
                    </Txt>
                  )}
                </View>
              </Pressable>
            );
          })}
          {compact && meds.length > 4 && (
            <Txt variant="footnote" tone="muted">
              and {meds.length - 4} more in Progress → Health
            </Txt>
          )}
        </View>
      )}
      <MedsSheet visible={manage} onClose={() => setManage(false)} />
    </Card>
  );
}

// ── Fasting ───────────────────────────────────

const fmtDur = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};

export function FastingCard() {
  const fasting = useStore((s) => s.health.fasting);
  const setHealth = useStore((s) => s.setHealth);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!fasting.start) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [fasting.start]);

  const running = fasting.start !== null;
  const elapsed = running ? now - fasting.start! : 0;
  const goalMs = fasting.goalHours * 3600_000;
  const last = fasting.history[fasting.history.length - 1];
  const start = () => {
    setNow(Date.now());
    setHealth({ fasting: { ...fasting, start: Date.now() } });
  };
  const end = () => setHealth({ fasting: { ...fasting, start: null, history: [...fasting.history, { start: fasting.start!, end: Date.now() }].slice(-60) } });
  const reached = fasting.history.filter((f) => f.end - f.start >= goalMs).length;

  return (
    <Card style={{ flexGrow: 1 }}>
      <Head icon="time" color={DATA.calories} title="Fasting" sub={running ? `Goal ${fasting.goalHours} hours` : "Time a fast, like 16:8. Start it after your last meal."} />
      {running ? (
        <View style={{ gap: SPACE.sm }} accessibilityLiveRegion="polite">
          <Txt variant="display" num>
            {fmtDur(elapsed)}
          </Txt>
          <Meter value={Math.min(elapsed, goalMs)} max={goalMs} color={DATA.calories} height={8} />
          <Txt variant="caption" tone="muted" num>
            {elapsed >= goalMs ? `Goal reached. Eat when you’re ready.` : `${fmtDur(goalMs - elapsed)} to go. Ends around ${new Date(fasting.start! + goalMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`}
          </Txt>
          <Button label="End fast" variant="secondary" onPress={end} />
        </View>
      ) : (
        <View style={{ gap: SPACE.sm }}>
          <Segmented
            value={fasting.goalHours}
            onChange={(g) => setHealth({ fasting: { ...fasting, goalHours: g } })}
            options={[12, 14, 16, 18].map((h) => ({ value: h, label: `${h} h` }))}
          />
          <Button label="Start fast" icon="play" onPress={start} />
          {last && (
            <Txt variant="footnote" tone="muted" num>
              Last fast: {fmtDur(last.end - last.start)}. {reached} of {fasting.history.length} reached the goal.
            </Txt>
          )}
        </View>
      )}
    </Card>
  );
}

// ── Sleep consistency ─────────────────────────

export function SleepCard() {
  const days = useStore((s) => s.days);
  const target = useStore((s) => s.targets.sleepHours);
  const st = useMemo(() => sleepStats(days, todayKey(), target), [days, target]);
  return (
    <Card style={{ flexGrow: 1 }}>
      <Head icon="moon" color={DATA.sleep} title="Sleep consistency" sub="Going to bed and waking at the same times matters as much as hours." />
      <View style={styles.vitals}>
        <Vital label="Consistency" value={st.consistency === null ? undefined : String(st.consistency)} unit="/ 100" />
        <Vital label="Average sleep" value={st.avg === null ? undefined : formatNumber(st.avg, 1)} unit="h" />
        <Vital label="Sleep debt, 7 nights" value={formatNumber(st.debt, 1)} unit="h" />
        <Vital label="Bedtime varies by" value={st.bedSpread === null ? undefined : `±${st.bedSpread}`} unit="min" />
      </View>
      {st.consistency === null && (
        <Txt variant="footnote" tone="muted" style={{ marginTop: SPACE.sm }}>
          Log bed and wake times for 5 nights to see your consistency score.
        </Txt>
      )}
    </Card>
  );
}

// ── Medical ID ────────────────────────────────

export function MedicalIdCard() {
  const { c } = useTheme();
  const medical = useStore((s) => s.health.medical);
  const [edit, setEdit] = useState(false);
  const rows: [string, string | undefined][] = [
    ["Blood group", medical.bloodGroup],
    ["Allergies", medical.allergies],
    ["Conditions", medical.conditions],
    ["Medicines", medical.medicines],
    ["Emergency contact", [medical.contactName, medical.contactPhone].filter(Boolean).join(", ") || undefined],
    ["Notes", medical.notes],
  ];
  const filled = rows.filter(([, v]) => v);
  return (
    <Card>
      <Head icon="medical" color="#ee7a7f" title="Medical ID" sub="What someone helping you in an emergency should know." action={<Button label={filled.length ? "Edit" : "Set up"} size="sm" variant="secondary" onPress={() => setEdit(true)} />} />
      {filled.length ? (
        <View style={[styles.idList, { backgroundColor: c.raised }]}>
          {filled.map(([k, v], i) => (
            <View key={k} style={[styles.idRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }]}>
              <Txt variant="caption" tone="muted" style={{ width: 120 }}>
                {k}
              </Txt>
              <Txt variant="body" style={{ flex: 1 }}>
                {v}
              </Txt>
            </View>
          ))}
        </View>
      ) : (
        <Txt variant="caption" tone="muted">
          Add your blood group, allergies and an emergency contact. Takes a minute.
        </Txt>
      )}
      <MedicalIdSheet visible={edit} onClose={() => setEdit(false)} />
    </Card>
  );
}

// ── Alerts and patterns ───────────────────────

export function useAlerts() {
  const today = todayKey();
  const { days, weights, targets } = useStore(useShallow((s) => ({ days: s.days, weights: s.weights, targets: s.targets })));
  return useMemo(() => alerts(today, days, weights, targets), [today, days, weights, targets]);
}

/** Shown only when there is something to look at. */
export function AlertsCard() {
  const list = useAlerts();
  return (
    <Card>
      <Head icon="pulse" color={list.length ? TONE.watch : TONE.good} title="Worth a look" sub={list.length ? "Trends in your readings. Not a diagnosis." : "Nothing in your recent readings needs attention."} />
      {list.length > 0 && (
        <View style={{ gap: 10 }}>
          {list.map((a) => (
            <View key={a.key} style={styles.alert}>
              <View style={[styles.alertDot, { backgroundColor: TONE[a.tone] }]} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="bodyStrong">{a.title}</Txt>
                <Txt variant="caption" tone="muted">
                  {a.body}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

export function FindingsCard() {
  const { c } = useTheme();
  const today = todayKey();
  const { days, meals, workouts, targets } = useStore(useShallow((s) => ({ days: s.days, meals: s.meals, workouts: s.workouts, targets: s.targets })));
  const list = useMemo(() => findings(today, days, meals, workouts, targets), [today, days, meals, workouts, targets]);
  return (
    <Card>
      <Head icon="git-network" color={DATA.carbs} title="What affects what" sub="Patterns in your last 60 days. The more you log, the more it finds." />
      {list.length ? (
        <View style={{ gap: 8 }}>
          {list.map((f) => (
            <View key={f.key} style={[styles.finding, { backgroundColor: c.raised }]}>
              <Ionicons name={f.better ? "trending-up" : "trending-down"} size={16} color={f.better ? TONE.good : TONE.watch} />
              <Txt variant="body" style={{ flex: 1 }}>
                {f.text}
              </Txt>
            </View>
          ))}
        </View>
      ) : (
        <EmptyState icon="git-network-outline" title="Still learning your patterns" body="Log sleep and mood most days for a few weeks, along with food and workouts, and patterns show up here." />
      )}
    </Card>
  );
}

export function ReportLink() {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => router.navigate("/report" as Href)}
      accessibilityRole="link"
      accessibilityLabel="Open the doctor report, ready to print or save as PDF"
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.report, { backgroundColor: hovered ? c.chip : c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <IconBadge icon="document-text" color={DATA.water} tinted />
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong">Doctor report</Txt>
        <Txt variant="caption" tone="muted">
          Your last 90 days on one page. Print it or save it as a PDF.
        </Txt>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: 12, alignItems: "flex-start", marginBottom: SPACE.md },
  tag: { alignSelf: "flex-start", borderRadius: RADIUS.pill, paddingHorizontal: 8, paddingVertical: 2 },
  readRow: { flexDirection: "row", alignItems: "center", gap: SPACE.md },
  score: { width: 68, height: 68, borderRadius: 34, borderWidth: 4, alignItems: "center", justifyContent: "center" },
  factors: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  factor: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 5 },
  vitals: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  vital: { flexBasis: "47%", flexGrow: 1, borderRadius: RADIUS.md, padding: 12, gap: 3 },
  medRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 10 },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  idList: { borderRadius: RADIUS.lg, paddingHorizontal: SPACE.md },
  idRow: { flexDirection: "row", gap: 12, paddingVertical: 10 },
  alert: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  alertDot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  finding: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: RADIUS.md, padding: 12 },
  report: { flexDirection: "row", alignItems: "center", gap: 12, padding: SPACE.md, borderRadius: RADIUS.xl, borderWidth: 1 },
});
