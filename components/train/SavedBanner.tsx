// Shown after finishing a workout, with any new personal records.
import { Card, IconButton, Row, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { View } from "react-native";

import { NextStep } from "@/components/today/NextStep";
import { DATA } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatLength, formatNumber } from "@/lib/date";
import type { Workout } from "@/lib/store";

export interface SavedWorkout {
  w: Workout;
  prs: { name: string; weight: number; reps: number }[];
}

export function SavedBanner({ saved, onClose }: { saved: SavedWorkout; onClose: () => void }) {
  const { c } = useTheme();
  const { w, prs } = saved;
  const exercises = `${w.exercises.length} ${w.exercises.length === 1 ? "exercise" : "exercises"}`;
  return (
    <View style={{ gap: 12 }}>
      <Card tone="pearl">
        <Row gap={12}>
          <Ionicons name={prs.length ? "trophy" : "checkmark-circle"} size={28} color={prs.length ? DATA.calories : c.success} />
          <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
            <Txt variant="bodyStrong">
              {prs.length ? `Workout saved, with ${prs.length === 1 ? "a new personal record" : `${prs.length} new personal records`}` : "Workout saved"}
            </Txt>
            <Txt variant="caption" tone="muted" num>
              {formatNumber(w.volume)} kg in {formatLength(w.durationSec)} across {exercises}.
              {prs.length ? ` ${prs.map((p) => `${p.name} ${formatNumber(p.weight, 1)} kg × ${p.reps}`).join(", ")}.` : ""}
            </Txt>
          </View>
          <IconButton icon="close" label="Dismiss" size={32} onPress={onClose} />
        </Row>
      </Card>
      <NextStep skip="training" />
    </View>
  );
}
