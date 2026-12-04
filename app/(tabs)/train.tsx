// Train: plan the week, start a workout, see the week, records and history. The pieces live
// in components/train.
import { useState } from "react";
import { View } from "react-native";

import { ActiveWorkout } from "@/components/train/ActiveWorkout";
import { History } from "@/components/train/History";
import { Planner } from "@/components/train/Planner";
import { Records } from "@/components/train/Records";
import { Routines } from "@/components/train/Routines";
import { SavedBanner, SavedWorkout } from "@/components/train/SavedBanner";
import { WeekSummary } from "@/components/train/WeekSummary";
import { Button, Cell, Grid, Screen } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

export default function Train() {
  const { isWide } = useLayout();
  const active = useStore((s) => s.activeWorkout);
  const startWorkout = useStore((s) => s.startWorkout);
  const [saved, setSaved] = useState<SavedWorkout | null>(null);

  if (active) return <ActiveWorkout active={active} onSaved={setSaved} />;

  return (
    <Screen title="Train" action={isWide ? <Button label="Start workout" icon="play" onPress={startWorkout} /> : undefined}>
      <View style={{ gap: SPACE.stack }}>
        {saved && <SavedBanner saved={saved} onClose={() => setSaved(null)} />}
        {!isWide && <Button label="Start workout" icon="play" size="lg" full onPress={startWorkout} />}
        <Planner />
        <Grid>
          <Cell>
            <View style={{ gap: SPACE.stack }}>
              <WeekSummary />
              <Records />
            </View>
          </Cell>
          <Cell>
            <View style={{ gap: SPACE.stack }}>
              <Routines />
              <History />
            </View>
          </Cell>
        </Grid>
      </View>
    </Screen>
  );
}
