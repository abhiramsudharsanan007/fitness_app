// Seven small rounded bars, one per day, for a home tile. Days that met the
// goal take the goal colour; empty days show as a dot; today's label is bold.
// A bar glides to its new height when you log something; nothing moves on first show.
import { View } from "react-native";

import { Txt } from "@/components/ui";
import { useTween } from "@/hooks/use-tween";
import { useTheme } from "@/hooks/use-theme";
import { fromKey, todayKey } from "@/lib/date";

function Bar({ slot, width, height, color }: { slot: number; width: number; height: number; color: string }) {
  const h = useTween(height);
  return (
    <View style={{ width: slot, alignItems: "center" }}>
      <View style={{ width, height: h, borderRadius: width / 2, backgroundColor: color }} />
    </View>
  );
}

export function MiniBars({
  keys,
  values,
  color,
  goal,
  goalColor,
  height = 64,
  onArt,
}: {
  keys: string[];
  values: (number | null)[];
  color: string;
  goal?: number;
  goalColor?: string;
  height?: number;
  /** On a scene tile: white bars and labels. */
  onArt?: boolean;
}) {
  const { c } = useTheme();
  const today = todayKey();
  const max = Math.max(goal ?? 0, ...values.map((v) => v ?? 0), 1);
  const width = 11;
  const slot = 20;
  return (
    <View style={{ gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ height, flexDirection: "row", alignItems: "flex-end", gap: 2 }}>
        {values.map((v, i) => {
          const h = v ? Math.max(width, (v / max) * height) : width;
          const met = goal && v !== null && v >= goal;
          return <Bar key={keys[i]} slot={slot} width={width} height={h} color={v ? (met && goalColor ? goalColor : color) : onArt ? "rgba(255,255,255,0.22)" : c.track} />;
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {keys.map((k) => (
          <Txt key={k} variant="footnote" tone={onArt ? undefined : k === today ? "ink" : "subtle"} color={onArt ? (k === today ? "#ffffff" : "rgba(255,255,255,0.75)") : undefined} center style={{ width: slot, fontSize: 10, fontWeight: k === today ? "700" : "400" }}>
            {fromKey(k).getDate()}
          </Txt>
        ))}
      </View>
    </View>
  );
}
