// Seven small rounded bars, one per day, for a home tile. Days that met the
// goal take the goal colour; empty days show as a dot; today's label is bold.
import { View } from "react-native";

import { Txt } from "@/components/ui";
import { useDrawIn } from "@/hooks/use-draw-in";
import { useTheme } from "@/hooks/use-theme";
import { fromKey, todayKey } from "@/lib/date";

export function MiniBars({
  keys,
  values,
  color,
  goal,
  goalColor,
  height = 64,
}: {
  keys: string[];
  values: (number | null)[];
  color: string;
  goal?: number;
  goalColor?: string;
  height?: number;
}) {
  const { c } = useTheme();
  const grow = useDrawIn(800, 200);
  const today = todayKey();
  const max = Math.max(goal ?? 0, ...values.map((v) => v ?? 0), 1);
  const width = 11;
  const slot = 20;
  return (
    <View style={{ gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ height, flexDirection: "row", alignItems: "flex-end", gap: 2 }}>
        {values.map((v, i) => {
          const h = v ? Math.max(width, (v / max) * height * grow) : width;
          const met = goal && v !== null && v >= goal;
          return (
            <View key={keys[i]} style={{ width: slot, alignItems: "center" }}>
              <View style={{ width, height: h, borderRadius: width / 2, backgroundColor: v ? (met && goalColor ? goalColor : color) : c.track }} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {keys.map((k) => (
          <Txt key={k} variant="footnote" tone={k === today ? "ink" : "subtle"} center style={{ width: slot, fontSize: 10, fontWeight: k === today ? "700" : "400" }}>
            {fromKey(k).getDate()}
          </Txt>
        ))}
      </View>
    </View>
  );
}
