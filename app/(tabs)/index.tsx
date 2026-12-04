// Today: the day as a set of tiles, each opening its full history. A filter at
// the top narrows them to one area of health.
import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { AccountSheet, Avatar } from "@/components/account/AccountSheet";
import { QuickAddSheet } from "@/components/health/QuickAddSheet";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { Categories, Category } from "@/components/today/Categories";
import { GetStarted } from "@/components/today/GetStarted";
import { Insight } from "@/components/today/Insight";
import { MoodTile } from "@/components/today/MoodTile";
import { ActivityTile, ExerciseTile, FoodTile, SleepTile, StepsTile, WaterTile, WeightTile, WorkoutsTile } from "@/components/today/Tiles";
import { Button, Cell, Grid, Screen } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { greeting, longDate } from "@/lib/date";
import { useStore } from "@/lib/store";

const TILES: { key: string; Tile: () => React.JSX.Element; in: Category[]; wide?: boolean }[] = [
  { key: "activity", Tile: ActivityTile, in: ["activity"], wide: true },
  { key: "steps", Tile: StepsTile, in: ["activity"] },
  { key: "food", Tile: FoodTile, in: ["food"] },
  { key: "sleep", Tile: SleepTile, in: ["sleep"] },
  { key: "water", Tile: WaterTile, in: ["food"] },
  { key: "exercise", Tile: ExerciseTile, in: ["activity"] },
  { key: "workouts", Tile: WorkoutsTile, in: ["activity"] },
  { key: "weight", Tile: WeightTile, in: ["body"] },
  { key: "mood", Tile: MoodTile, in: ["body", "sleep"] },
];

export default function Today() {
  const { isWide } = useLayout();
  const name = useStore((s) => s.profile.name);
  const [account, setAccount] = useState(false);
  const [adding, setAdding] = useState(false);
  const [log, setLog] = useState<QuickKind | null>(null);
  const [cat, setCat] = useState<Category>("all");
  const shown = TILES.filter((t) => cat === "all" || t.in.includes(cat));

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
            <Avatar size={36} />
          </Pressable>
        )
      }
    >
      <View style={{ gap: SPACE.stack }}>
        <GetStarted onLog={setLog} />
        <Insight onLog={setLog} />
        <Categories value={cat} onChange={setCat} />
        <Grid>
          {shown.map(({ key, Tile, wide }, i) => (
            <Cell key={`${cat}-${key}`} span={wide && cat === "all" ? 2 : 1}>
              {/* Tiles settle in one after another; reduced motion turns this off. */}
              <Animated.View entering={FadeInDown.duration(380).delay(i * 50)} style={{ flexGrow: 1 }}>
                <Tile />
              </Animated.View>
            </Cell>
          ))}
        </Grid>
      </View>
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
      <QuickAddSheet visible={adding} onClose={() => setAdding(false)} onLog={setLog} />
      <QuickLog kind={log} onClose={() => setLog(null)} />
    </Screen>
  );
}
