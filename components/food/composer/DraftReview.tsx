// Review step: the AI's estimate, item by item, before anything is saved.
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { Button, Row, Segmented, Stat, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { ParsedFood } from "@/lib/api";
import { formatNumber } from "@/lib/date";
import { MealType } from "@/lib/store";
import { MEAL_OPTIONS } from "../meal-time";

export type Draft = ParsedFood & {
  meal: MealType;
  source: "ai" | "photo";
  photoUri?: string;
};

export function DraftReview({
  draft,
  onChange,
  onSave,
  onReset,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  onSave: () => void;
  onReset: () => void;
}) {
  const { c } = useTheme();
  return (
    <View style={{ gap: SPACE.md }}>
      <View style={[styles.draft, { backgroundColor: c.canvas }]}>
        <Row gap={12}>
          {draft.photoUri ? <Image source={{ uri: draft.photoUri }} style={styles.photo} contentFit="cover" /> : null}
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{draft.name}</Txt>
            <Txt variant="footnote" tone="muted">
              {draft.source === "photo" ? "Estimated from your photo" : "Estimated from your description"}
            </Txt>
          </View>
        </Row>
        {draft.items.length > 0 && (
          <View style={{ gap: 6, marginTop: 4 }}>
            {draft.items.map((it, i) => (
              <Row key={`${it.name}-${i}`} gap={12}>
                <View style={{ flex: 1 }}>
                  <Txt variant="caption">{it.name}</Txt>
                  {it.qty ? (
                    <Txt variant="footnote" tone="muted">
                      {it.qty}
                    </Txt>
                  ) : null}
                </View>
                <Txt variant="footnote" tone="muted" num>
                  {it.protein} g P, {it.carbs} g C, {it.fat} g F
                </Txt>
                <Txt variant="captionStrong" num style={{ minWidth: 64, textAlign: "right" }}>
                  {formatNumber(it.kcal)} kcal
                </Txt>
              </Row>
            ))}
          </View>
        )}
        <Row gap={SPACE.lg} wrap style={{ marginTop: 4 }}>
          <Stat value={formatNumber(draft.kcal)} unit="kcal" label="Calories" color={DATA.calories} size="metricSm" />
          <Stat value={String(draft.protein)} unit="g" label="Protein" color={DATA.protein} size="metricSm" />
          <Stat value={String(draft.carbs)} unit="g" label="Carbs" color={DATA.carbs} size="metricSm" />
          <Stat value={String(draft.fat)} unit="g" label="Fat" color={DATA.fat} size="metricSm" />
        </Row>
        <Txt variant="footnote" tone="subtle">
          AI estimate. Portions vary; you can adjust each item after saving.
        </Txt>
      </View>
      <Segmented value={draft.meal} onChange={(v) => onChange({ ...draft, meal: v })} options={MEAL_OPTIONS} />
      <Row gap={10} wrap>
        <Button label={`Add to ${draft.meal}`} onPress={onSave} />
        <Button label="Start over" variant="pearl" onPress={onReset} />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  draft: { borderRadius: 14, padding: SPACE.md, gap: 8 },
  photo: { width: 56, height: 56, borderRadius: RADIUS.md },
});
