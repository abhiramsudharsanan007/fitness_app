// Body: weight, body measurements, recent days, targets and profile.
// The cards live in components/body.
import { useState } from "react";
import { View } from "react-native";

import { AccountSheet } from "@/components/account/AccountSheet";
import { MeasurementsCard, ProfileCard, RecentCard, TargetsCard, WeightCard } from "@/components/body/Cards";
import { ConnectionsLink } from "@/components/body/ConnectionsLink";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { Cell, Grid, Screen } from "@/components/ui";
import { SPACE } from "@/constants/theme";

export default function Body() {
  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [account, setAccount] = useState(false);

  return (
    <Screen title="Body">
      <View style={{ gap: SPACE.stack }}>
        <ConnectionsLink />
        <Grid>
          <Cell>
            <WeightCard onLog={() => setQuick("weight")} />
          </Cell>
          <Cell>
            <MeasurementsCard />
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
      </View>

      <QuickLog kind={quick} onClose={() => setQuick(null)} />
      <AccountSheet visible={account} onClose={() => setAccount(false)} />
    </Screen>
  );
}
