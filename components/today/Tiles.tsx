// The home tiles on Today. Each shows one number big, a small chart, and
// opens the full history when tapped. On phones the small tiles sit two to a
// row (HalfTile), with smaller type. While nothing is logged today, Steps,
// Food, Water and Sleep show a dusk scene and invite you to log instead; the
// big numbers glide to their new value when you add something.
import { Href, router } from "expo-router";
import { ReactNode, createContext, useContext, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Rings } from "@/components/health/Rings";
import { QuickKind } from "@/components/health/QuickLog";
import { IconName, Row, TapCard, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { useTween } from "@/hooks/use-tween";
import { dayRings, exerciseMinutes } from "@/lib/analytics";
import { formatNumber, todayKey } from "@/lib/date";
import { DEFAULT_ACTIVE_MINUTES } from "@/lib/health";
import { weekDates } from "@/lib/plan";
import { dayTotals, useStore } from "@/lib/store";
import { readiness } from "@/lib/wellness";
import { useWeightUnit } from "@/lib/units";
import { MiniBars } from "./MiniBars";
import { ActivityArt, ART_BG, ArtFade, ExerciseArt, FoodArt, SleepArt, StepsArt, WaterArt, WeightArt } from "./TileArt";

type LogProps = { onLog?: (k: QuickKind) => void };

/** Set by Today around a tile that shares its row with another (phones). */
export const HalfTile = createContext(false);

/** This calendar week, Monday first, like the planner. */
const useWeek = () => {
  const today = todayKey();
  return useMemo(() => weekDates(today), [today]);
};

/** Tile shell: a title at the top, then whatever the tile shows. */
function Tile({
  title,
  label,
  onPress,
  children,
  style,
  onArt,
  overlay,
}: {
  title: string;
  label: string;
  onPress: () => void;
  children: ReactNode;
  style?: object;
  onArt?: boolean;
  /** A button of its own inside the tile (kept outside the tile's button). */
  overlay?: ReactNode;
}) {
  return (
    <View style={{ flexGrow: 1 }}>
      <TapCard label={label} onPress={onPress} style={[styles.tile, style]}>
        {/* Above the scene art, which fills the tile behind everything. */}
        <Txt
          variant={onArt ? "bodyStrong" : "body"}
          color={onArt ? "#ffffff" : undefined}
          style={{ marginBottom: SPACE.sm, position: "relative", zIndex: 2 }}
        >
          {title}
        </Txt>
        {children}
      </TapCard>
      {overlay ? <View style={styles.overlay}>{overlay}</View> : null}
    </View>
  );
}

/** The big number with its unit, and a line under it. */
function Big({
  value,
  n,
  format = (x) => formatNumber(x),
  unit,
  sub,
  onArt,
}: {
  value?: string;
  /** A number to show (glides to a new value when it changes) instead of fixed text. */
  n?: number;
  format?: (n: number) => string;
  unit?: string;
  sub?: string;
  onArt?: boolean;
}) {
  const half = useContext(HalfTile);
  const shown = useTween(n ?? 0);
  if (n !== undefined) value = format(shown);
  return (
    <View style={{ flexShrink: 1 }}>
      <Row gap={4} align="baseline">
        <Txt variant={half ? "title" : "numeral"} num color={onArt ? "#ffffff" : undefined}>
          {value}
        </Txt>
        {unit ? (
          <Txt
            variant="bodyStrong"
            tone={onArt ? undefined : "muted"}
            color={onArt ? "rgba(255,255,255,0.8)" : undefined}
          >
            {unit}
          </Txt>
        ) : null}
      </Row>
      {sub ? (
        <Txt
          variant="caption"
          tone={onArt ? undefined : "muted"}
          color={onArt ? "rgba(255,255,255,0.8)" : undefined}
          num
        >
          {sub}
        </Txt>
      ) : null}
    </View>
  );
}

/**
 * A tile drawn on a dusk scene (Steps, Food, Sleep, Water): the title, then
 * either the day's numbers or, with nothing logged yet, a call to action, all
 * in white on the picture. The text keeps to the left so it never runs into
 * the picture on narrow phones.
 */
function SceneTile({ title, label, onPress, art, bg, overlay, full, children }: { title: string; label: string; onPress: () => void; art: ReactNode; bg: string; overlay?: ReactNode; /** Use the whole width (tiles with their own chart on the right). */ full?: boolean; children: ReactNode }) {
  const half = useContext(HalfTile);
  return (
    <Tile title={title} onArt label={label} onPress={onPress} style={[{ minHeight: half ? 150 : 170, borderWidth: 0, backgroundColor: bg }, half && styles.half]} overlay={overlay}>
      {half ? (
        <>
          {/* Lifted, so the picture sits above the numbers. */}
          <View style={[styles.halfArt, !!overlay && { opacity: 0.6 }]}>{art}</View>
          <ArtFade color={bg} high={!!overlay} />
        </>
      ) : (
        art
      )}
      <View style={{ flex: 1, justifyContent: "flex-end", maxWidth: full || half ? undefined : "66%", paddingBottom: overlay ? 48 : 0 }}>{children}</View>
    </Tile>
  );
}

/** The call to action on an empty scene tile ("Log steps"). */
function Cta({ text, hint }: { text: string; hint: string }) {
  const half = useContext(HalfTile);
  return (
    <View>
      <Txt variant={half ? "metricSm" : "display"} color="#ffffff">
        {text}
      </Txt>
      <Txt variant="caption" color="rgba(255,255,255,0.85)">
        {hint}
      </Txt>
    </View>
  );
}

/** A slim white progress line for a scene tile; glides when the value changes. */
function SceneProgress({ value, label }: { value: number; label: string }) {
  const p = useTween(Math.max(0, Math.min(1, value)));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}
      style={styles.sceneTrack}
    >
      <View style={[styles.sceneFill, { width: `${p * 100}%` }]} />
    </View>
  );
}

function Split({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <Row justify="space-between" align="flex-end" gap={SPACE.md}>
      {left}
      {right}
    </Row>
  );
}

/** Today's readiness as a chip on the Daily activity tile; opens Health. */
function ReadinessChip() {
  const today = todayKey();
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const targets = useStore((s) => s.targets);
  const r = useMemo(() => readiness(today, days, workouts, targets), [today, days, workouts, targets]);
  if (!r) return null;
  return (
    <Pressable
      onPress={() => router.navigate("/trends?view=health" as Href)}
      accessibilityRole="link"
      accessibilityLabel={`Readiness ${r.score} out of 100: ${r.title}. Open Health`}
      hitSlop={6}
      style={({ pressed }) => [styles.addChip, pressed && { transform: [{ scale: 0.96 }] }]}
    >
      <Ionicons name="flash" size={15} color="#ffffff" />
      <Txt variant="captionStrong" color="#ffffff" num>
        Readiness {r.score}
      </Txt>
      <Txt variant="caption" color="rgba(255,255,255,0.85)" numberOfLines={1} style={{ flexShrink: 1 }}>
        {r.title}
      </Txt>
      <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.8)" />
    </Pressable>
  );
}

export function ActivityTile({ withReadiness }: { withReadiness?: boolean }) {
  const { isWide, width } = useLayout();
  const today = todayKey();
  const meals = useStore((s) => s.meals);
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const targets = useStore((s) => s.targets);
  const rings = dayRings(today, { meals, days, workouts, weights, targets });
  const icons: Record<string, IconName> = {
    exercise: "flame",
    move: "footsteps",
    fuel: "nutrition",
  };
  const size = isWide ? 150 : Math.min(140, Math.round(width * 0.34));
  return (
    <SceneTile
      title="Daily activity"
      label="Daily activity. Open Progress"
      onPress={() => router.navigate("/trends")}
      art={<ActivityArt />}
      bg={ART_BG.activity}
      full
      overlay={withReadiness ? <ReadinessChip /> : undefined}
    >
      <Row justify="space-between" gap={SPACE.md}>
        <View style={{ gap: 12, flexShrink: 1 }}>
          {rings.map((r) => (
            <Row key={r.key} gap={10}>
              <View style={[styles.ringIcon, { backgroundColor: r.color }]}>
                <Ionicons name={icons[r.key]} size={15} color="#16122e" />
              </View>
              <View>
                <Txt variant="metricSm" num color="#ffffff">
                  {formatNumber(r.value)}
                </Txt>
                <Txt variant="footnote" num color="rgba(255,255,255,0.8)">
                  of {formatNumber(r.goal)} {r.unit}
                </Txt>
              </View>
            </Row>
          ))}
        </View>
        <Rings rings={rings} size={size} label="Today’s rings" animate />
      </Row>
    </SceneTile>
  );
}

export function StepsTile({ onLog }: LogProps) {
  const days = useStore((s) => s.days);
  const goal = useStore((s) => s.targets.steps);
  const now = days[todayKey()]?.steps ?? 0;
  return (
    <SceneTile
      title="Steps"
      label={now ? `Steps: ${formatNumber(now)} of ${formatNumber(goal)}. Open history` : "Steps: not logged today. Log steps"}
      onPress={() => (!now && onLog ? onLog("steps") : router.navigate("/metric/steps" as Href))}
      art={<StepsArt />}
      bg={ART_BG.steps}
    >
      {now ? (
        <View style={{ gap: SPACE.sm }}>
          <Big onArt n={now} sub={`of ${formatNumber(goal)} steps`} />
          <SceneProgress value={now / goal} label={`${Math.round((now / goal) * 100)}% of your step goal`} />
        </View>
      ) : (
        <Cta text="Log steps" hint={`Goal ${formatNumber(goal)} today`} />
      )}
    </SceneTile>
  );
}

/** The week so far, Monday first: all exercise minutes, with the workouts and what they lifted. */
export function ExerciseTile() {
  const keys = useWeek();
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const goal = useStore((s) => s.targets.activeMinutes ?? DEFAULT_ACTIVE_MINUTES);
  const mins = keys.map((k) => exerciseMinutes(k, workouts, days) || null);
  const week = workouts.filter((w) => keys.includes(w.date));
  const kg = week.reduce((a, w) => a + w.volume, 0);
  const total = mins.reduce<number>((a, v) => a + (v ?? 0), 0);
  const sessions = `${week.length} ${week.length === 1 ? "workout" : "workouts"}`;
  return (
    <SceneTile
      title="Exercise this week"
      label={`Exercise this week: ${total} minutes, ${sessions}. Open history`}
      onPress={() => router.navigate("/metric/exercise" as Href)}
      art={<ExerciseArt />}
      bg={ART_BG.exercise}
      full
    >
      <Split
        left={<Big onArt n={total} unit="min" sub={`${sessions}${kg ? `, ${formatNumber(kg)} kg lifted` : ""}. Goal ${goal} min a day`} />}
        right={<MiniBars onArt keys={keys} values={mins} color="rgba(255,255,255,0.5)" goal={goal} goalColor="#ffffff" />}
      />
    </SceneTile>
  );
}

export function FoodTile() {
  const half = useContext(HalfTile);
  const meals = useStore((s) => s.meals);
  const goal = useStore((s) => s.targets.kcal);
  const today = todayKey();
  const t = useMemo(() => dayTotals(meals.filter((m) => m.date === today)), [meals, today]);
  const left = goal - t.kcal;
  return (
    <SceneTile
      title="Food"
      label={t.kcal ? `Food: ${formatNumber(t.kcal)} of ${formatNumber(goal)} kcal. Open Eat` : "Food: nothing logged today. Open Eat"}
      onPress={() => router.navigate("/food")}
      art={<FoodArt />}
      bg={ART_BG.food}
    >
      {t.kcal ? (
        <View style={{ gap: SPACE.sm }}>
          <Big onArt n={t.kcal} unit="kcal" sub={left >= 0 ? `${formatNumber(left)} left today` : `${formatNumber(-left)} over today`} />
          <SceneProgress value={t.kcal / goal} label={`${Math.round((t.kcal / goal) * 100)}% of your calories`} />
          {!half && (
            <Txt variant="footnote" color="rgba(255,255,255,0.85)" num>
              {formatNumber(t.protein)} g protein, {formatNumber(t.carbs)} g carbs, {formatNumber(t.fat)} g fat
            </Txt>
          )}
        </View>
      ) : (
        <Cta text="Log a meal" hint={`${formatNumber(goal)} kcal to go today`} />
      )}
    </SceneTile>
  );
}

export function WaterTile({ onLog }: LogProps) {
  const days = useStore((s) => s.days);
  const goal = useStore((s) => s.targets.waterMl);
  const now = days[todayKey()]?.waterMl ?? 0;
  return (
    <SceneTile
      title="Water"
      label={now ? `Water: ${formatNumber(now / 1000, 2)} of ${formatNumber(goal / 1000, 2)} litres. Open history` : "Water: nothing logged today. Log water"}
      onPress={() => (!now && onLog ? onLog("water") : router.navigate("/metric/water" as Href))}
      art={<WaterArt />}
      bg={ART_BG.water}
      overlay={<AddWater />}
    >
      {now ? (
        <View style={{ gap: SPACE.sm }}>
          <Big onArt n={now / 1000} format={(x) => formatNumber(x, 2)} unit="L" sub={`of ${formatNumber(goal / 1000, 2)} L`} />
          <SceneProgress value={now / goal} label={`${Math.round((now / goal) * 100)}% of your water goal`} />
        </View>
      ) : (
        <Cta text="Add water" hint={`Goal ${formatNumber(goal / 1000, 2)} L today`} />
      )}
    </SceneTile>
  );
}

/** "+ 250 ml", a button of its own on the Water tile. */
function AddWater() {
  const addWater = useStore((s) => s.addWater);
  return (
    <Pressable
      onPress={() => addWater(250)}
      accessibilityRole="button"
      accessibilityLabel="Add 250 ml of water"
      hitSlop={6}
      style={({ pressed }) => [styles.addChip, pressed && { transform: [{ scale: 0.94 }] }]}
    >
      <Ionicons name="add" size={18} color="#ffffff" />
      <Txt variant="captionStrong" color="#ffffff">
        250 ml
      </Txt>
    </Pressable>
  );
}

export function SleepTile({ onLog }: LogProps) {
  const hours = useStore((s) => s.days[todayKey()]?.sleepHours);
  const bed = useStore((s) => s.days[todayKey()]?.bedTime);
  const wake = useStore((s) => s.days[todayKey()]?.wakeTime);
  const goal = useStore((s) => s.targets.sleepHours);
  return (
    <SceneTile
      title="Sleep"
      label={hours ? `Sleep: ${hours} hours last night. Open history` : "Sleep: not logged. Log sleep"}
      onPress={() => (!hours && onLog ? onLog("sleep") : router.navigate("/metric/sleep" as Href))}
      art={<SleepArt />}
      bg={ART_BG.sleep}
    >
      {hours ? (
        <View style={{ gap: SPACE.sm }}>
          <Big onArt n={hours} format={(x) => formatNumber(x, 1)} unit="h" sub={bed && wake ? `${bed} to ${wake}, goal ${goal} h` : `last night, goal ${goal} h`} />
          <SceneProgress value={hours / goal} label={`${Math.round((hours / goal) * 100)}% of your sleep goal`} />
        </View>
      ) : (
        <Cta text="Log sleep" hint="How long did you sleep last night?" />
      )}
    </SceneTile>
  );
}

export function WeightTile() {
  const half = useContext(HalfTile);
  const weights = useStore((s) => s.weights);
  const goal = useStore((s) => s.profile.goalWeight);
  const w = useWeightUnit();
  const latest = weights[weights.length - 1]?.kg;
  const start = weights[0]?.kg ?? latest;
  const total = goal - (start ?? goal);
  const progress = !latest || Math.abs(total) < 0.1 ? 0 : Math.max(0, Math.min(1, (latest - start!) / total));
  return (
    <SceneTile
      title="Weight"
      label={latest ? `Weight: ${w.fmt(latest)}. Open history` : "Weight: no weigh-ins. Open history"}
      onPress={() => router.navigate("/metric/weight" as Href)}
      art={<WeightArt />}
      bg={ART_BG.weight}
    >
      <View style={{ gap: SPACE.sm }}>
        <Big
          onArt
          value={latest ? formatNumber(w.show(latest), 1) : "–"}
          unit={w.unit}
          sub={half ? `Goal ${w.fmt(goal)}` : `Goal ${w.fmt(goal)}, ${Math.round(progress * 100)}% of the way`}
        />
        <SceneProgress value={progress} label={`${Math.round(progress * 100)}% of the way to your goal weight`} />
      </View>
    </SceneTile>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: RADIUS.xl, padding: 20, minHeight: 150 },
  half: { padding: 16 },
  halfArt: { position: "absolute", top: -36, bottom: 36, left: 0, right: 0, pointerEvents: "none" },
  overlay: { position: "absolute", left: 20, right: 20, bottom: 20, alignItems: "flex-start", pointerEvents: "box-none" },
  ringIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  addChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  sceneTrack: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.22)", overflow: "hidden", maxWidth: 220 },
  sceneFill: { height: 6, borderRadius: 3, backgroundColor: "#ffffff" },
});
