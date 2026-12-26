// Today, in the order people use it: the week's range with the one next step,
// calories left, today's training, the checklist, then the tiles.
// Phones put the small tiles two to a row.
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useShallow } from "zustand/react/shallow";

import { AccountSheet, Avatar } from "@/components/account/AccountSheet";
import { FastingCard, MedsCard, ReadinessCard } from "@/components/health-hub/Cards";
import { CycleCard } from "@/components/health-hub/Cycle";
import { QuickAddSheet } from "@/components/health/QuickAddSheet";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { CaloriesHero } from "@/components/today/CaloriesHero";
import { Checklist } from "@/components/today/Checklist";
import { EditToday } from "@/components/today/EditToday";
import { GetStarted } from "@/components/today/GetStarted";
import { Insight } from "@/components/today/Insight";
import { MoodTile } from "@/components/today/MoodTile";
import { PlanTile } from "@/components/today/PlanTile";
import { WeekStrip } from "@/components/today/WeekStrip";
import { ActivityTile, ExerciseTile, FoodTile, HalfTile, SleepTile, StepsTile, WaterTile, WeightTile } from "@/components/today/Tiles";
import { Button, Card, Cell, Grid, Notice, Screen, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { useFirstShow } from "@/hooks/use-tween";
import { greeting, longDate, todayKey } from "@/lib/date";
import { hasPlan } from "@/lib/plan";
import { useStore } from "@/lib/store";
import { syncNow, useSync } from "@/lib/sync";
import { hasNutritionTargets, isTeen } from "@/lib/health";
import { RoutinePrompt } from "@/components/train/RoutineRules";
import { TILE_META, TileKey, arrangeTiles, defaultHidden, phoneRows } from "@/lib/today-layout";

type TileProps = { onLog: (k: QuickKind) => void; withReadiness?: boolean };
const TILES: Record<TileKey, (p: TileProps) => React.JSX.Element> = {
  readiness: ({ onLog }) => <ReadinessCard compact onCheckIn={() => onLog("checkin")} />,
  activity: ({ withReadiness }) => <ActivityTile withReadiness={withReadiness} />,
  plan: PlanTile,
  steps: StepsTile,
  food: FoodTile,
  sleep: SleepTile,
  water: WaterTile,
  exercise: ExerciseTile,
  weight: WeightTile,
  mood: MoodTile,
  meds: () => <MedsCard compact />,
  fasting: FastingCard,
  cycle: () => <CycleCard compact />,
};
const META = Object.fromEntries(TILE_META.map((t) => [t.key, t])) as Record<TileKey, (typeof TILE_META)[number]>;

export default function Today() {
  const { isWide } = useLayout();
  const router = useRouter();
  const name = useStore((s) => s.profile.name);
  const teen = useStore((s) => isTeen(s.profile.age));
  const hasTargets = useStore((s) => hasNutritionTargets(s.profile));
  const focus = useStore((s) => s.settings.focus);
  const sync = useSync((s) => s.phase);
  const [account, setAccount] = useState(false);
  const [adding, setAdding] = useState(false);
  const [log, setLog] = useState<QuickKind | null>(null);
  const [editing, setEditing] = useState(false);
  // The tiles settle in once per session; coming back to Today later shows them at rest.
  const opening = useFirstShow("today-tiles");
  const saved = useStore((s) => s.settings.tiles);
  const used = useStore(
    useShallow((s) => ({
      fasting: s.health.fasting.start !== null || s.health.fasting.history.length > 0,
      checkedIn: Object.values(s.days).some((d) => d.soreness !== undefined || d.stress !== undefined),
      cycle: Object.values(s.days).some((d) => d.period),
      plan: hasPlan(s.plan),
    })),
  );
  const tiles = useMemo(() => arrangeTiles(saved, defaultHidden({ ...used, rings: hasTargets }).filter((key) => key !== "plan" && key !== "readiness")), [saved, used, hasTargets]);
  const available = tiles.filter((t) => (hasTargets || !["activity", "food"].includes(t.key)) && (!teen || !["fasting", "weight"].includes(t.key)));
  const shown = available.filter((t) => t.shown).map((t) => t.key);
  // Readiness rides on the activity tile when both show; training has its own place at the top.
  const foldReadiness = shown.includes("activity") && shown.includes("readiness");
  const grid = shown.filter((key) => key !== "plan" && !(foldReadiness && key === "readiness"));
  // On the very first day "Your first week" is the only list, so there aren't two to choose from.
  const settled = useStore((s) => {
    const today = todayKey();
    return !!s.settings.checklistHidden || s.meals.some((m) => m.date < today) || s.workouts.some((w) => w.date < today) || Object.keys(s.days).some((d) => d < today);
  });
  const render = (key: TileKey) => {
    const Tile = TILES[key];
    return <Tile onLog={setLog} withReadiness={key === "activity" && foldReadiness} />;
  };
  const settle = (i: number) => (opening ? FadeInDown.duration(380).delay(Math.min(i, 8) * 50) : undefined);

  return (
    <Screen
      title={name ? `${greeting()}, ${name.trim().split(/\s+/)[0]}` : greeting()}
      subtitle={longDate()}
      action={
        isWide ? (
          <Button label="Quick add" icon="add" onPress={() => setAdding(true)} />
        ) : (
          // Phones have no sidebar, so the account lives on the avatar here.
          <Pressable onPress={() => setAccount(true)} accessibilityRole="button" accessibilityLabel="Account and settings" hitSlop={8} style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <Avatar size={42} ring />
          </Pressable>
        )
      }
    >
      <View style={{ gap: SPACE.stack }}>
        {(sync === "offline" || sync === "error") && <Notice tone="info" action={<Button label="Retry sync" size="sm" variant="plain" onPress={() => void syncNow()} />}>
          {sync === "offline" ? "Offline. Changes are saved on this device." : "Account sync is delayed. Changes are saved on this device."}
        </Notice>}
        <WeekStrip>
          <Insight onLog={setLog} />
        </WeekStrip>
        {/* Side by side on wide screens, one after another on phones. */}
        <View style={isWide ? { flexDirection: "row", gap: SPACE.stack, alignItems: "stretch" } : { gap: SPACE.stack }}>
          {(hasTargets || shown.includes("plan")) && (
            <View style={[{ gap: SPACE.stack }, isWide && { flex: 1 }]}>
              {hasTargets && <CaloriesHero />}
              {shown.includes("plan") && render("plan")}
            </View>
          )}
          {settled && <View style={isWide && { flex: 1 }}><Checklist onLog={setLog} /></View>}
        </View>
        <RoutinePrompt onLog={setLog} />
        {!hasTargets && focus && (
          <Card>
            <View style={{ gap: SPACE.sm }}>
              <Txt variant="bodyStrong">{focus === "strength" ? "Build strength" : focus === "movement" ? "Move more" : "Improve sleep"}</Txt>
              <Button label={focus === "strength" ? "Open Train" : focus === "movement" ? "Log movement" : "Log sleep"}
                variant="secondary" onPress={() => focus === "strength" ? router.navigate("/train") : setLog(focus === "movement" ? "active" : "sleep")} />
            </View>
          </Card>
        )}
        {!teen && <GetStarted onLog={setLog} />}
        {/* Tiles settle in one after another on the first visit; reduced motion turns this off. */}
        {isWide ? (
          <Grid>
            {grid.map((key, i) => (
              <Cell key={key} span={META[key].wide ? 2 : 1}>
                <Animated.View entering={settle(i)} style={{ flexGrow: 1 }}>
                  {render(key)}
                </Animated.View>
              </Cell>
            ))}
          </Grid>
        ) : (
          phoneRows(grid).map((row, i) => (
            <Animated.View key={row.join("-")} entering={settle(i)} style={{ flexDirection: "row", gap: SPACE.stack }}>
              {row.map((key) => (
                <View key={key} style={{ flex: 1, minWidth: 0 }}>
                  <HalfTile.Provider value={row.length > 1}>{render(key)}</HalfTile.Provider>
                </View>
              ))}
            </Animated.View>
          ))
        )}
        <View style={{ alignItems: "center" }}>
          <Button label="Edit Today" icon="options-outline" variant="plain" size="sm" onPress={() => setEditing(true)} />
        </View>
      </View>
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
      <QuickAddSheet visible={adding} onClose={() => setAdding(false)} onLog={setLog} />
      <QuickLog kind={log} onClose={() => setLog(null)} />
      <EditToday visible={editing} onClose={() => setEditing(false)} tiles={available} />
    </Screen>
  );
}
