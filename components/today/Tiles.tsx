// The home tiles on Today. Each shows one number big, a small 7-day chart, and
// opens the full history when tapped.
import { Href, router } from "expo-router";
import { ReactNode, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Rings } from "@/components/health/Rings";
import { IconName, Meter, Row, TapCard, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { DATA, RADIUS, RING, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { dayRings, exerciseMinutes } from "@/lib/analytics";
import { formatNumber, lastNDays, todayKey } from "@/lib/date";
import { DEFAULT_ACTIVE_MINUTES } from "@/lib/health";
import { dayTotals, useStore } from "@/lib/store";
import { useWeightUnit } from "@/lib/units";
import { MiniBars } from "./MiniBars";
import { SleepArt } from "./SleepArt";

const useWeek = () => useMemo(() => lastNDays(7), []);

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
        <Txt
          variant="body"
          color={onArt ? "#ffffff" : undefined}
          style={{ marginBottom: SPACE.sm }}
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
  unit,
  sub,
  onArt,
}: {
  value: string;
  unit?: string;
  sub?: string;
  onArt?: boolean;
}) {
  return (
    <View style={{ flexShrink: 1 }}>
      <Row gap={4} align="baseline">
        <Txt variant="numeral" num color={onArt ? "#ffffff" : undefined}>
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

function Split({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <Row justify="space-between" align="flex-end" gap={SPACE.md}>
      {left}
      {right}
    </Row>
  );
}

export function ActivityTile() {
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
    <Tile
      title="Daily activity"
      label="Daily activity. Open Progress"
      onPress={() => router.navigate("/trends")}
    >
      <Row justify="space-between" gap={SPACE.md}>
        <View style={{ gap: 12, flexShrink: 1 }}>
          {rings.map((r) => (
            <Row key={r.key} gap={10}>
              <View style={[styles.ringIcon, { backgroundColor: r.color }]}>
                <Ionicons name={icons[r.key]} size={15} color="#16122e" />
              </View>
              <View>
                <Txt variant="metricSm" num>
                  {formatNumber(r.value)}
                </Txt>
                <Txt variant="footnote" tone="muted" num>
                  of {formatNumber(r.goal)} {r.unit}
                </Txt>
              </View>
            </Row>
          ))}
        </View>
        <Rings rings={rings} size={size} label="Today’s rings" animate />
      </Row>
    </Tile>
  );
}

export function StepsTile() {
  const keys = useWeek();
  const days = useStore((s) => s.days);
  const goal = useStore((s) => s.targets.steps);
  const now = days[todayKey()]?.steps ?? 0;
  return (
    <Tile
      title="Steps"
      label={`Steps: ${formatNumber(now)} of ${formatNumber(goal)}. Open history`}
      onPress={() => router.navigate("/metric/steps" as Href)}
    >
      <Split
        left={
          <Big
            value={formatNumber(now)}
            sub={`of ${formatNumber(goal)} steps`}
          />
        }
        right={
          <MiniBars
            keys={keys}
            values={keys.map((k) => days[k]?.steps ?? null)}
            color={`${RING.move}55`}
            goal={goal}
            goalColor={RING.move}
          />
        }
      />
    </Tile>
  );
}

export function ExerciseTile() {
  const keys = useWeek();
  const days = useStore((s) => s.days);
  const workouts = useStore((s) => s.workouts);
  const goal = useStore(
    (s) => s.targets.activeMinutes ?? DEFAULT_ACTIVE_MINUTES,
  );
  const mins = keys.map((k) => exerciseMinutes(k, workouts, days) || null);
  const week = keys.filter((k) => workouts.some((w) => w.date === k)).length;
  const total = mins.reduce<number>((a, v) => a + (v ?? 0), 0);
  return (
    <Tile
      title="Exercise this week"
      label={`Exercise: ${total} minutes this week. Open history`}
      onPress={() => router.navigate("/metric/exercise" as Href)}
    >
      <Split
        left={
          <Big
            value={formatNumber(total)}
            unit="min"
            sub={`${week} ${week === 1 ? "workout" : "workouts"}, goal ${goal} min a day`}
          />
        }
        right={
          <MiniBars
            keys={keys}
            values={mins}
            color={`${RING.exercise}55`}
            goal={goal}
            goalColor={RING.exercise}
          />
        }
      />
    </Tile>
  );
}

export function FoodTile() {
  const keys = useWeek();
  const meals = useStore((s) => s.meals);
  const goal = useStore((s) => s.targets.kcal);
  const today = todayKey();
  const t = useMemo(
    () => dayTotals(meals.filter((m) => m.date === today)),
    [meals, today],
  );
  const perDay = useMemo(
    () =>
      keys.map(
        (k) => dayTotals(meals.filter((m) => m.date === k)).kcal || null,
      ),
    [keys, meals],
  );
  const left = goal - t.kcal;
  return (
    <Tile
      title="Food"
      label={`Food: ${formatNumber(t.kcal)} of ${formatNumber(goal)} kcal. Open Eat`}
      onPress={() => router.navigate("/food")}
    >
      <Split
        left={
          <Big
            value={formatNumber(t.kcal)}
            sub={left >= 0 ? `kcal eaten, ${formatNumber(left)} left` : `kcal eaten, ${formatNumber(-left)} over`}
          />
        }
        right={<MiniBars keys={keys} values={perDay} color={DATA.calories} />}
      />
      <Txt variant="caption" tone="muted" num style={{ marginTop: SPACE.sm }}>
        {formatNumber(t.protein)} g protein, {formatNumber(t.carbs)} g carbs,{" "}
        {formatNumber(t.fat)} g fat
      </Txt>
    </Tile>
  );
}

export function WaterTile() {
  const { c } = useTheme();
  const keys = useWeek();
  const days = useStore((s) => s.days);
  const goal = useStore((s) => s.targets.waterMl);
  const addWater = useStore((s) => s.addWater);
  const now = days[todayKey()]?.waterMl ?? 0;
  return (
    <Tile
      title="Water"
      label={`Water: ${formatNumber(now / 1000, 2)} of ${formatNumber(goal / 1000, 2)} litres. Open history`}
      onPress={() => router.navigate("/metric/water" as Href)}
      overlay={
        <Pressable
          onPress={() => addWater(250)}
          accessibilityRole="button"
          accessibilityLabel="Add 250 ml of water"
          hitSlop={6}
          style={({ pressed }) => [
            styles.addChip,
            { borderColor: c.hairline, backgroundColor: c.chip },
            pressed && { transform: [{ scale: 0.94 }] },
          ]}
        >
          <Ionicons name="add" size={18} color={c.ink} />
          <Txt variant="captionStrong">250 ml</Txt>
        </Pressable>
      }
    >
      <Split
        left={
          <View style={{ paddingBottom: 48 }}>
            <Big
              value={formatNumber(now / 1000, 2)}
              unit="L"
              sub={`of ${formatNumber(goal / 1000, 2)} L`}
            />
          </View>
        }
        right={
          <MiniBars
            keys={keys}
            values={keys.map((k) => days[k]?.waterMl ?? null)}
            color={`${DATA.water}66`}
            goal={goal}
            goalColor={DATA.water}
          />
        }
      />
    </Tile>
  );
}

export function SleepTile() {
  const hours = useStore((s) => s.days[todayKey()]?.sleepHours);
  const bed = useStore((s) => s.days[todayKey()]?.bedTime);
  const wake = useStore((s) => s.days[todayKey()]?.wakeTime);
  const goal = useStore((s) => s.targets.sleepHours);
  return (
    <Tile
      title="Sleep"
      onArt
      label={
        hours
          ? `Sleep: ${hours} hours last night. Open history`
          : "Sleep: not logged. Open history"
      }
      onPress={() => router.navigate("/metric/sleep" as Href)}
      style={{ minHeight: 160, borderWidth: 0, backgroundColor: "#2b2a7a" }}
    >
      <SleepArt />
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        {hours ? (
          <Big
            onArt
            value={formatNumber(hours, 1)}
            unit="h"
            sub={bed && wake ? `${bed} to ${wake}, goal ${goal} h` : `last night, goal ${goal} h`}
          />
        ) : (
          <Big
            onArt
            value="Log sleep"
            sub="How long did you sleep last night?"
          />
        )}
      </View>
    </Tile>
  );
}

export function WeightTile() {
  const weights = useStore((s) => s.weights);
  const goal = useStore((s) => s.profile.goalWeight);
  const w = useWeightUnit();
  const latest = weights[weights.length - 1]?.kg;
  const start = weights[0]?.kg ?? latest;
  const total = goal - (start ?? goal);
  const progress =
    !latest || Math.abs(total) < 0.1
      ? 0
      : Math.max(0, Math.min(1, (latest - start!) / total));
  return (
    <Tile
      title="Weight"
      label={
        latest
          ? `Weight: ${w.fmt(latest)}. Open history`
          : "Weight: no weigh-ins. Open history"
      }
      onPress={() => router.navigate("/metric/weight" as Href)}
    >
      <Split
        left={
          <Big
            value={latest ? formatNumber(w.show(latest), 1) : "–"}
            unit={w.unit}
            sub={`Goal ${w.fmt(goal)}`}
          />
        }
        right={
          <View style={{ width: "45%", gap: 6, paddingBottom: 4 }}>
            <Meter value={progress} max={1} color={DATA.weight} height={10} />
            <Txt variant="footnote" tone="muted" num>
              {Math.round(progress * 100)}% of the way
            </Txt>
          </View>
        }
      />
    </Tile>
  );
}

export function WorkoutsTile() {
  const keys = useWeek();
  const workouts = useStore((s) => s.workouts);
  const week = workouts.filter((w) => keys.includes(w.date));
  const sec = week.reduce((a, w) => a + w.durationSec, 0);
  const kg = week.reduce((a, w) => a + w.volume, 0);
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return (
    <Tile
      title="Workouts this week"
      label={`${week.length} workouts this week. Open Train`}
      onPress={() => router.navigate("/train")}
    >
      <Split
        left={
          <Big
            value={`${h}:${String(m).padStart(2, "0")}`}
            sub={`${week.length} ${week.length === 1 ? "session" : "sessions"}, ${formatNumber(kg)} kg lifted`}
          />
        }
        right={
          <MiniBars
            keys={keys}
            values={keys.map(
              (k) =>
                week
                  .filter((w) => w.date === k)
                  .reduce((a, w) => a + w.durationSec / 60, 0) || null,
            )}
            color={DATA.training}
          />
        }
      />
    </Tile>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: RADIUS.xl, padding: 20, minHeight: 150 },
  overlay: { position: "absolute", left: 20, bottom: 20 },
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
  },
});
