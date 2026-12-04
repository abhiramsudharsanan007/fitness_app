// The pieces of choosing a body goal, shared by first-run setup and the Body
// goal sheet in Progress: "which looks closest to you now", "what are you
// aiming for" and "your path" (now → target, pace, phases).
import { Pressable, StyleSheet, View } from "react-native";

import { Segmented, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import type { Sex } from "@/lib/health";
import {
  BF_LEVELS,
  BodyGoal,
  Experience,
  EXPERIENCE,
  GOALS,
  goalInfo,
  Pace,
  PACES,
  PhysiquePlan,
} from "@/lib/physique";
import { formatWeight, WeightUnit } from "@/lib/units";

import { BodyFigure, FigureShape, fatFromBf } from "./BodyFigure";

/** The dusk colour behind every figure, in light and dark mode alike. */
export const FIGURE_BG = "#2a2160";
const SELECT = "#c9c1ff";

/** How much muscle each look shows. */
const GOAL_MUSCLE: Record<BodyGoal, number> = { lean: 0.35, athletic: 0.6, muscular: 0.95, toned: 0.5, strong: 0.85, healthy: 0.3 };
/** A guess at today's muscle from training age. */
const NOW_MUSCLE: Record<Experience, number> = { new: 0.15, some: 0.35, years: 0.55 };

export function goalShape(sex: Sex, goal: BodyGoal): FigureShape {
  const g = goalInfo(goal);
  return { fat: fatFromBf(sex, (g.bf[sex][0] + g.bf[sex][1]) / 2), muscle: GOAL_MUSCLE[goal] };
}

export function nowShape(sex: Sex, bf: number, experience: Experience = "new"): FigureShape {
  return { fat: fatFromBf(sex, bf), muscle: NOW_MUSCLE[experience] };
}

/** Selectable tile with a figure on the dusk background. */
function FigureTile({
  selected,
  onPress,
  label,
  sub,
  a11y,
  children,
  width,
}: {
  selected: boolean;
  onPress: () => void;
  label: string;
  sub?: string;
  a11y: string;
  children: React.ReactNode;
  width: number | `${number}%`;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={a11y}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      style={({ pressed }) => [
        styles.tile,
        { width, borderColor: selected ? SELECT : "transparent" },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
    >
      <View style={styles.figure}>{children}</View>
      <Txt variant="captionStrong" color="#ffffff" center>
        {label}
      </Txt>
      {sub ? (
        <Txt variant="footnote" color="rgba(255,255,255,0.78)" center numberOfLines={2}>
          {sub}
        </Txt>
      ) : null}
      {selected && (
        <View style={styles.check}>
          <Ionicons name="checkmark-circle" size={20} color={SELECT} />
        </View>
      )}
    </Pressable>
  );
}

/** "Which looks closest to you now?" Six figures from lean to high body fat. */
export function BodyNowPicker({
  sex,
  value,
  onChange,
}: {
  sex: Sex;
  value: number | null;
  onChange: (bf: number) => void;
}) {
  const { isWide } = useLayout();
  const levels = BF_LEVELS[sex];
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Which looks closest to you now?">
      {levels.map((bf, i) => (
        <FigureTile
          key={bf}
          selected={value === bf}
          onPress={() => onChange(bf)}
          label={i === levels.length - 1 ? `${bf}%+` : `~${bf}%`}
          a11y={`About ${bf}% body fat`}
          width={isWide ? "31.5%" : "31%"}
        >
          <BodyFigure sex={sex} {...nowShape(sex, bf, "some")} size={isWide ? 150 : 136} glide={false} id={`now${bf}`} />
        </FigureTile>
      ))}
    </View>
  );
}

/** "What are you aiming for?" One card per look. */
export function GoalPicker({ sex, value, onChange }: { sex: Sex; value: BodyGoal | null; onChange: (g: BodyGoal) => void }) {
  const { isWide } = useLayout();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="What are you aiming for?">
      {GOALS.map((g) => (
        <FigureTile
          key={g.key}
          selected={value === g.key}
          onPress={() => onChange(g.key)}
          label={g.label}
          sub={g.blurb}
          a11y={`${g.label}. ${g.blurb}`}
          width={isWide ? "31.5%" : "48%"}
        >
          <BodyFigure sex={sex} {...goalShape(sex, g.key)} size={isWide ? 160 : 150} glide={false} id={`goal${g.key}`} />
        </FigureTile>
      ))}
    </View>
  );
}

const weeksText = (w: number) => (w >= 10 ? `about ${Math.round(w / 4.35)} months` : `${w} weeks`);

/** Now → target, the goal range, pace, training age and the phases. */
export function PathView({
  sex,
  bodyFat,
  plan,
  unit,
  pace,
  onPace,
  experience,
  onExperience,
}: {
  sex: Sex;
  bodyFat: number;
  plan: PhysiquePlan;
  unit: WeightUnit;
  pace: Pace;
  onPace: (p: Pace) => void;
  experience: Experience;
  onExperience: (e: Experience) => void;
}) {
  const { c } = useTheme();
  const { target } = plan;
  const [lo, hi] = plan.targetBf;
  const rangeText =
    Math.abs(target.high - target.low) < 1
      ? `about ${formatWeight(target.mid, unit)}`
      : `about ${formatWeight(target.low, unit).replace(/\s?(kg|lb)$/, "")}–${formatWeight(target.high, unit)}`;

  return (
    <View style={{ gap: SPACE.lg }}>
      <View style={styles.compare} accessibilityLabel={`Now about ${Math.round(bodyFat)}% body fat. Goal: ${plan.goal.label}, ${lo}–${hi}% body fat, ${rangeText}.`}>
        <View style={styles.compareSide} accessible={false}>
          <BodyFigure sex={sex} {...nowShape(sex, bodyFat, experience)} size={150} id="pathNow" />
          <Txt variant="captionStrong" color="#ffffff">
            Now
          </Txt>
          <Txt variant="footnote" color="rgba(255,255,255,0.78)">
            ~{Math.round(bodyFat)}% body fat
          </Txt>
        </View>
        <Ionicons name="arrow-forward" size={22} color="rgba(255,255,255,0.7)" />
        <View style={styles.compareSide} accessible={false}>
          <BodyFigure sex={sex} {...goalShape(sex, plan.goal.key)} size={150} id="pathGoal" />
          <Txt variant="captionStrong" color="#ffffff">
            {plan.goal.label}
          </Txt>
          <Txt variant="footnote" color="rgba(255,255,255,0.78)">
            {lo}–{hi}% body fat
          </Txt>
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Txt variant="title">Goal weight {rangeText}</Txt>
        <Txt tone="muted">
          Worked out from your lean mass ({formatWeight(plan.leanNow, unit)} today
          {plan.leanTarget - plan.leanNow >= 0.5 ? `, ${formatWeight(plan.leanTarget, unit)} with new muscle` : ""}) at {lo}–{hi}% body fat.
          It&apos;s an estimate: the mirror and your waist matter more than the exact number.
        </Txt>
      </View>

      <View style={{ gap: 6 }}>
        <Txt variant="captionStrong" tone="muted">
          Pace
        </Txt>
        <Segmented fill value={pace} onChange={onPace} options={PACES.map((p) => ({ value: p.key, label: p.label }))} />
        <Txt variant="footnote" tone="subtle">
          {PACES.find((p) => p.key === pace)?.hint}
        </Txt>
      </View>

      {plan.goal.muscle > 0 && (
        <View style={{ gap: 6 }}>
          <Txt variant="captionStrong" tone="muted">
            Lifting experience
          </Txt>
          <Segmented fill value={experience} onChange={onExperience} options={EXPERIENCE.map((e) => ({ value: e.key, label: e.label }))} />
        </View>
      )}

      <View style={[styles.phases, { backgroundColor: c.raised }]}>
        <Txt variant="captionStrong" tone="muted">
          Your path · {weeksText(plan.totalWeeks)}
        </Txt>
        {plan.phases.map((p, i) => (
          <View key={i} style={styles.phase}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: i === 0 ? c.primary : c.inkSubtle }]} />
              {i < plan.phases.length - 1 && <View style={[styles.line, { backgroundColor: c.hairline }]} />}
            </View>
            <View style={{ flex: 1, gap: 2, paddingBottom: i < plan.phases.length - 1 ? SPACE.md : 0 }}>
              <Txt variant="bodyStrong">
                {i === 0 ? "Now: " : "Then: "}
                {p.title}
              </Txt>
              <Txt variant="caption" tone="muted">
                {p.kind === "maintain"
                  ? `Stay around ${formatWeight(p.fromKg, unit)}.`
                  : `${formatWeight(p.fromKg, unit)} → ${formatWeight(p.toKg, unit)} in ${weeksText(p.weeks)}, ending near ${Math.round(p.bfEnd)}% body fat.`}{" "}
                {p.detail}
              </Txt>
            </View>
          </View>
        ))}
      </View>

      {plan.notes.map((n) => (
        <Txt key={n} variant="caption" tone="muted">
          {n}
        </Txt>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "space-between" },
  tile: {
    backgroundColor: FIGURE_BG,
    borderRadius: RADIUS.lg,
    borderWidth: 2,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 2,
  },
  figure: { marginBottom: 6, alignItems: "center" },
  check: { position: "absolute", top: 8, right: 8 },
  compare: {
    backgroundColor: FIGURE_BG,
    borderRadius: RADIUS.xl,
    paddingVertical: SPACE.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
  },
  compareSide: { alignItems: "center", gap: 2 },
  phases: { borderRadius: RADIUS.lg, padding: SPACE.md, gap: SPACE.sm },
  phase: { flexDirection: "row", gap: 12 },
  rail: { width: 12, alignItems: "center", paddingTop: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  line: { width: 2, flex: 1, marginTop: 4 },
});
