// Progress: how things are going (Trends), where you are now (Body) and the
// health hub (Health), as three views of one tab. /trends?view=body and
// ?view=health open the others; /body redirects here.
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { BodyView } from "@/components/progress/BodyView";
import { HealthView } from "@/components/progress/HealthView";
import { RANGES, TrendsView } from "@/components/progress/TrendsView";
import { Screen, Segmented } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import type { RangeDays } from "@/lib/analytics";

type View_ = "trends" | "body" | "health";

export default function Progress() {
  const params = useLocalSearchParams<{ view?: string }>();
  const view: View_ = params.view === "body" || params.view === "health" ? params.view : "trends";
  const [range, setRange] = useState<RangeDays>(7);
  const label = RANGES.find((r) => r.value === range)!.label;

  return (
    <Screen
      title="Progress"
      subtitle={
        view === "body" ? "Weight, measurements, targets and profile" : view === "health" ? "Readiness, vitals, medicines and your patterns" : `Last ${label}, compared with the ${range} days before`
      }
    >
      <View style={{ gap: SPACE.stack }}>
        <Segmented
          fill
          value={view}
          onChange={(v) => router.setParams({ view: v })}
          options={[
            { value: "trends", label: "Trends" },
            { value: "body", label: "Body" },
            { value: "health", label: "Health" },
          ]}
        />
        {view === "body" ? <BodyView /> : view === "health" ? <HealthView /> : <TrendsView range={range} onRange={setRange} />}
      </View>
    </Screen>
  );
}
