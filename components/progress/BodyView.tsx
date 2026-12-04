// Progress → Body: body goal, weight, body measurements, recent days, targets and profile.
// The cards live in components/body.
import { useState } from "react";
import { View } from "react-native";

import { AccountSheet } from "@/components/account/AccountSheet";
import { MeasurementsCard, ProfileCard, RecentCard, TargetsCard, WeightCard } from "@/components/body/Cards";
import { ConnectionsLink } from "@/components/body/ConnectionsLink";
import { GoalCard } from "@/components/goal/GoalCard";
import { TapeCard } from "@/components/health-hub/Tape";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { Cell, Grid } from "@/components/ui";
import { SPACE } from "@/constants/theme";

export function BodyView() {
  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [account, setAccount] = useState(false);

  return (
    <View style={{ gap: SPACE.stack }}>
      <ConnectionsLink />
      <Grid>
        <Cell span={2}>
          <GoalCard />
        </Cell>
        <Cell>
          <WeightCard onLog={() => setQuick("weight")} />
        </Cell>
        <Cell>
          <MeasurementsCard />
        </Cell>
        <Cell span={2}>
          <TapeCard />
        </Cell>
        <Cell span={2}>
          <RecentCard />
        </Cell>
        <Cell>
          <TargetsCard />
        </Cell>
        <Cell>
          <ProfileCard onAccount={() => setAccount(true)} />
        </Cell>
      </Grid>
      <QuickLog kind={quick} onClose={() => setQuick(null)} />
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
    </View>
  );
}
