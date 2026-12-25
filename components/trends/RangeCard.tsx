// "Your range": the period as mountains, one per day (one per week over three
// months), as tall as the share of the checklist that got done.
import { useMemo } from "react";
import { View } from "react-native";

import { Card, RangeScene, Txt } from "@/components/ui";
import { useChecklists } from "@/hooks/use-checklist";
import type { RangeDays } from "@/lib/analytics";
import { rangeOf } from "@/lib/checklist";
import { lastNDays, todayKey } from "@/lib/date";

export function RangeCard({ range }: { range: RangeDays }) {
  const today = todayKey();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new day moves the window
  const keys = useMemo(() => lastNDays(range), [range, today]);
  const lists = useChecklists(keys);
  const r = useMemo(() => rangeOf(keys, lists, range > 30 ? 7 : 1), [keys, lists, range]);
  const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
  return (
    <Card padded={false}>
      <View accessible accessibilityRole="image" accessibilityLabel={`Your range: ${days(r.climbed)} climbed in the last ${range}, ${r.summits} finished in full`}>
        <RangeScene id="range" height={176} ground={12} tall={0.56} active={r.peaks.length - 1} light={r.peaks.at(-1)?.progress ?? 0} peaks={r.peaks}>
          <View style={{ padding: 16 }}>
            <Txt variant="tagline" color="#ffffff">Your range</Txt>
          </View>
        </RangeScene>
      </View>
      <Txt variant="caption" tone="muted" style={{ padding: 16 }}>
        {r.climbed ? `${days(r.climbed)} climbed, ${r.summits} with a gold summit. ${range > 30 ? "Each mountain is a week." : "Each mountain is a day."}` : "Tick something off today and your first mountain rises."}
      </Txt>
    </Card>
  );
}
