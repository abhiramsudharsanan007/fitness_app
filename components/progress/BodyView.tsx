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
import { hasNutritionTargets, isTeen } from "@/lib/health";
import { useStore } from "@/lib/store";

export function BodyView() {
  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [account, setAccount] = useState(false);
  const teen = useStore((s) => isTeen(s.profile.age));
  const hasTargets = useStore((s) => hasNutritionTargets(s.profile));

  return (
    <View style={{ gap: SPACE.stack }}>
      <ConnectionsLink />
      <Grid>
        {hasTargets && <Cell span={2}>
          <GoalCard />
        </Cell>}
        {!teen && <Cell>
          <WeightCard onLog={() => setQuick("weight")} />
        </Cell>}
        {hasTargets && <Cell>
          <MeasurementsCard />
        </Cell>}
        {!teen && <Cell span={2}>
          <TapeCard />
        </Cell>}
        {hasTargets && <Cell span={2}>
          <RecentCard />
        </Cell>}
        {hasTargets && <Cell>
          <TargetsCard />
        </Cell>}
        {!teen && <Cell>
          <ProfileCard onAccount={() => setAccount(true)} />
        </Cell>}
      </Grid>
      <QuickLog kind={quick} onClose={() => setQuick(null)} />
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
    </View>
  );
}
