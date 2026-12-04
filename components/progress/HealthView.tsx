// Progress → Health: readiness, vitals, medicines, sleep, fasting, the
// Medical ID, anything worth a look, the user's own patterns, and the
// printable doctor report. Cards live in components/health-hub.
import { useState } from "react";
import { View } from "react-native";

import { AlertsCard, FastingCard, FindingsCard, MedicalIdCard, MedsCard, ReadinessCard, ReportLink, SleepCard, VitalsCard } from "@/components/health-hub/Cards";
import { CycleCard } from "@/components/health-hub/Cycle";
import { RemindersCard } from "@/components/health-hub/Reminders";
import { QuickKind, QuickLog } from "@/components/health/QuickLog";
import { Cell, Grid } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useStore } from "@/lib/store";

export function HealthView() {
  const [log, setLog] = useState<QuickKind | null>(null);
  // Cycle tracking for women, or anyone who has used it.
  const cycle = useStore((s) => s.profile.sex === "female" || Object.values(s.days).some((d) => d.period));
  return (
    <View style={{ gap: SPACE.stack }}>
      <Grid>
        <Cell>
          <ReadinessCard onCheckIn={() => setLog("checkin")} />
        </Cell>
        <Cell>
          <AlertsCard />
        </Cell>
        <Cell span={2}>
          <VitalsCard />
        </Cell>
        <Cell>
          <MedsCard />
        </Cell>
        <Cell>
          <SleepCard />
        </Cell>
        <Cell>
          <FastingCard />
        </Cell>
        {cycle && (
          <Cell>
            <CycleCard />
          </Cell>
        )}
        <Cell>
          <FindingsCard />
        </Cell>
        <Cell>
          <RemindersCard />
        </Cell>
        <Cell>
          <MedicalIdCard />
        </Cell>
      </Grid>
      <ReportLink />
      <QuickLog kind={log} onClose={() => setLog(null)} />
    </View>
  );
}
