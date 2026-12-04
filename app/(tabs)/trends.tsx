// Progress: how things are going (Trends) and where you are now (Body), as
// two views of one tab. /trends?view=body opens Body; /body redirects here.
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { BodyView } from "@/components/progress/BodyView";
import { RANGES, TrendsView } from "@/components/progress/TrendsView";
import { Screen, Segmented } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import type { RangeDays } from "@/lib/analytics";

type View_ = "trends" | "body";

export default function Progress() {
  const params = useLocalSearchParams<{ view?: string }>();
  const view: View_ = params.view === "body" ? "body" : "trends";
  const [range, setRange] = useState<RangeDays>(7);
  const label = RANGES.find((r) => r.value === range)!.label;

  return (
    <Screen
      title="Progress"
      subtitle={view === "body" ? "Weight, measurements, targets and profile" : `Last ${label}, compared with the ${range} days before`}
    >
      <View style={{ gap: SPACE.stack }}>
        <Segmented
          fill
          value={view}
          onChange={(v) => router.setParams({ view: v })}
          options={[
            { value: "trends", label: "Trends" },
            { value: "body", label: "Body" },
          ]}
        />
        {view === "body" ? <BodyView /> : <TrendsView range={range} onRange={setRange} />}
      </View>
    </Screen>
  );
}
