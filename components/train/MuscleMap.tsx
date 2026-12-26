import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { G, Path } from "react-native-svg";

import { BodyFigure } from "@/components/goal/BodyFigure";
import { Button, Segmented, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type Face = "front" | "back";
type Hit = readonly [x: number, y: number, width: number, height: number];
type Region = { label: string; muscles: string[]; path: string; hit: Hit; both?: boolean };

// Coordinates share BodyFigure's 100 × 200 canvas. Paired muscles draw on and
// respond to either side. The right side mirrors the same contour.
const REGIONS: Record<Face, Region[]> = {
  front: [
    { label: "Shoulders", muscles: ["shoulders"], hit: [29, 44, 22, 17], both: true, path: "M30 37 Q23 39 23 45 L27 51 Q33 48 36 42 Q34 38 30 37Z" },
    { label: "Chest", muscles: ["chest"], hit: [50, 51, 36, 18], both: true, path: "M48 43 Q41 39 36 43 L32 51 Q36 58 48 56Z" },
    { label: "Biceps", muscles: ["biceps"], hit: [27, 59, 19, 16], both: true, path: "M29 50 Q24 52 24 59 L26 67 Q30 65 32 58 Q32 53 29 50Z" },
    { label: "Forearms", muscles: ["forearms"], hit: [24, 78, 19, 21], both: true, path: "M26 68 Q21 70 20 78 L19 88 L24 88 Q28 81 29 74 Q29 70 26 68Z" },
    { label: "Core", muscles: ["abdominals"], hit: [50, 74, 32, 24], path: "M41 60 Q50 62 59 60 L59 78 Q56 87 50 90 Q44 87 41 78Z M50 63 V86 M43 69 H57 M44 76 H56" },
    { label: "Quads", muscles: ["quadriceps", "adductors"], hit: [39, 121, 22, 35], both: true, path: "M34 104 Q42 103 47 109 Q47 119 42 130 L39 138 Q33 135 32 122 Q30 110 34 104Z" },
  ],
  back: [
    { label: "Back", muscles: ["lats", "middle back", "lower back", "traps"], hit: [50, 62, 41, 47], path: "M49 36 L37 42 Q34 47 35 55 L42 74 L43 82 L50 85 L57 82 L58 74 L65 55 Q66 47 63 42 L51 36Z M50 42 V80" },
    { label: "Triceps", muscles: ["triceps"], hit: [26, 59, 21, 24], both: true, path: "M27 44 Q23 45 23 55 L25 68 Q30 69 31 59 L33 49 Q32 45 27 44Z" },
    { label: "Glutes", muscles: ["glutes", "abductors"], hit: [50, 96, 39, 20], both: true, path: "M49 86 Q43 83 36 88 L33 98 Q36 105 43 104 L49 100Z" },
    { label: "Hamstrings", muscles: ["hamstrings"], hit: [40, 122, 21, 35], both: true, path: "M34 106 Q42 104 47 108 L45 124 L41 138 Q35 136 34 128 Q30 114 34 106Z" },
    { label: "Calves", muscles: ["calves"], hit: [40, 156, 20, 32], both: true, path: "M39 141 Q44 143 44 152 Q44 162 40 172 Q35 167 35 157 Q33 147 39 141Z" },
  ],
};
const FACES: { label: string; value: Face }[] = [{ label: "Front", value: "front" }, { label: "Back", value: "back" }];
const SIZE = 272;
const SCALE = SIZE / 200;

export function MuscleMap({ selected, onSelect }: {
  selected: string | null;
  onSelect: (region: Pick<Region, "label" | "muscles"> | null) => void;
}) {
  const { c } = useTheme();
  const [face, setFace] = useState<Face>("front");
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const regions = REGIONS[face];
  const pick = (region: Region) => onSelect(selected === region.label ? null : region);
  const hover = (region: Region) => setHighlighted(region.label);
  const clearHighlight = () => setHighlighted(null);

  return (
    <View style={[styles.panel, { backgroundColor: c.raised, borderColor: c.hairline }]}>
      <Txt variant="bodyStrong">Choose a muscle group</Txt>
      <Segmented fill value={face} onChange={(side) => { clearHighlight(); setFace(side); }} options={FACES} />
      <View style={styles.content}>
        <View style={[styles.figure, { backgroundColor: c.canvas, borderColor: c.hairline }]}>
          <BodyFigure id="muscle-map" sex="male" fat={0.15} muscle={0.7} size={SIZE} color={c.inkSubtle} detail={c.canvas} glide={false} view={face}
            overlay={regions.map(({ label, path, both }) => {
              const active = selected === label;
              const focus = highlighted === label;
              const fill = active ? c.primary : focus ? c.primaryFocus : c.raised;
              const stroke = active || focus ? c.onPrimary : c.hairline;
              return (
                <G key={label} fill={fill} stroke={stroke} strokeWidth={active || focus ? 0.8 : 0.55}>
                  <Path d={path} />
                  {both && <Path d={path} transform="translate(100 0) scale(-1 1)" />}
                </G>
              );
            })}
          />
          {regions.flatMap((region) => {
            const [x, y, width, height] = region.hit;
            return (region.both && x !== 50 ? [x, 100 - x] : [x]).map((center, side) => (
              <Pressable key={`${region.label}-${side}`}
                accessibilityRole="button"
                accessibilityLabel={`Select ${region.label} on body map`}
                aria-pressed={selected === region.label}
                aria-hidden={side > 0 || undefined}
                importantForAccessibility={side > 0 ? "no" : "auto"}
                tabIndex={side > 0 ? -1 : 0}
                onPress={() => pick(region)}
                onHoverIn={() => hover(region)}
                onHoverOut={clearHighlight}
                onFocus={() => hover(region)}
                onBlur={clearHighlight}
                style={{
                  position: "absolute", left: (center - width / 2) * SCALE, top: (y - height / 2) * SCALE,
                  width: width * SCALE, height: height * SCALE,
                }}
              />
            ));
          })}
        </View>
        <View style={styles.legend}>
          {regions.map((region) => {
            const active = selected === region.label;
            return (
              <Pressable key={region.label} accessibilityRole="button" aria-pressed={active}
                onPress={() => pick(region)} onHoverIn={() => hover(region)} onHoverOut={clearHighlight}
                onFocus={() => hover(region)} onBlur={clearHighlight}
                style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
                  styles.choice, { backgroundColor: active ? c.primary : c.surface, borderColor: focused || highlighted === region.label ? c.primaryFocus : c.hairline },
                  pressed && { opacity: 0.76 },
                ]}
              >
                <Txt variant="captionStrong" color={active ? c.onPrimary : c.ink} style={{ flex: 1 }}>{region.label}</Txt>
                {active && <Ionicons name="checkmark" color={c.onPrimary} size={16} />}
              </Pressable>
            );
          })}
        </View>
      </View>
      {selected && <Button label="Clear filter" size="sm" variant="plain" onPress={() => onSelect(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACE.sm, gap: SPACE.sm },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACE.sm },
  figure: { width: SIZE / 2, height: SIZE, position: "relative", borderRadius: RADIUS.lg, overflow: "hidden" },
  legend: { flex: 1, maxWidth: 180, gap: 5 },
  choice: { minHeight: 37, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.md, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 4 },
});
