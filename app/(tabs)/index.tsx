// Today: the day at a glance. The pieces live in components/today.
import { useState } from "react";
import { Pressable, View } from "react-native";

import { AccountSheet, Avatar } from "@/components/account/AccountSheet";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { MealsCard, SleepCard, TrainingCard, WeekRingsCard, WeightCard } from "@/components/today/Cards";
import { DayHero } from "@/components/today/Hero";
import { QuickActions } from "@/components/today/QuickActions";
import { Cell, Grid, Screen } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useLayout } from "@/hooks/use-theme";
import { greeting, longDate } from "@/lib/date";
import { useStore } from "@/lib/store";

export default function Today() {
  const { isWide } = useLayout();
  const name = useStore((s) => s.profile.name);
  const [account, setAccount] = useState(false);
  const [quick, setQuick] = useState<QuickKind | null>(null);

  return (
    <Screen
      title={`${greeting()}, ${name}`}
      subtitle={longDate()}
      action={
        // Phones have no sidebar, so the account lives on the avatar here.
        isWide ? undefined : (
          <Pressable onPress={() => setAccount(true)} accessibilityRole="button" accessibilityLabel="Account and settings" hitSlop={8} style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <Avatar size={36} />
          </Pressable>
        )
      }
    >
      <View style={{ gap: SPACE.stack }}>
        <DayHero />
        <QuickActions onLog={setQuick} />
        <Grid>
          <Cell>
            <WeekRingsCard />
          </Cell>
          <Cell>
            <TrainingCard />
          </Cell>
          <Cell>
            <MealsCard />
          </Cell>
          <Cell>
            <SleepCard onLog={() => setQuick("sleep")} />
          </Cell>
          <Cell>
            <WeightCard onLog={() => setQuick("weight")} />
          </Cell>
        </Grid>
      </View>
      <QuickLog kind={quick} onClose={() => setQuick(null)} />
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
    </Screen>
  );
}
