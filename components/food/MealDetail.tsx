// Full breakdown of one logged meal: calories, macro split, and each item.
import { StyleSheet, View } from "react-native";

import { Button, Meter, Segmented, Sheet, SplitBar, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatNumber, relativeDay, timeNow, todayKey } from "@/lib/date";
import { FoodEntry, MEAL_TYPES, macroSplit, useStore } from "@/lib/store";

const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({ value: m, label: m.charAt(0).toUpperCase() + m.slice(1) }));

function MacroColumn({ label, grams, share, target, color }: { label: string; grams: number; share: number; target: number; color: string }) {
  return (
    <View style={{ flex: 1, minWidth: 88, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Txt variant="captionStrong" tone="muted">
          {label}
        </Txt>
      </View>
      <Txt variant="metricSm" num>
        {formatNumber(grams)}
        <Txt variant="caption" tone="muted">
          {" "}
          g
        </Txt>
      </Txt>
      <Txt variant="footnote" tone="muted" num>
        {Math.round(share * 100)}% of calories
      </Txt>
      <Meter value={grams} max={target} color={color} height={5} />
      <Txt variant="footnote" tone="subtle" num>
        {target > 0 ? `${Math.round((grams / target) * 100)}% of daily target` : ""}
      </Txt>
    </View>
  );
}

export function MealDetail({ meal, onClose }: { meal: FoodEntry | null; onClose: () => void }) {
  const { c } = useTheme();
  const targets = useStore((s) => s.targets);
  const updateMeal = useStore((s) => s.updateMeal);
  const removeMeal = useStore((s) => s.removeMeal);
  const addMeal = useStore((s) => s.addMeal);
  // Read the live entry so meal-type changes show straight away.
  const live = useStore((s) => (meal ? s.meals.find((m) => m.id === meal.id) : undefined));

  if (!meal || !live) return null;
  const m = live;
  const split = macroSplit(m);
  const hasItemNutrition = m.items.some((i) => i.kcal > 0);
  const isToday = m.date === todayKey();

  const logAgain = () => {
    const { id: _id, ...rest } = m;
    addMeal({ ...rest, date: todayKey(), time: timeNow() });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={m.name}
      footer={
        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap", justifyContent: "space-between", alignItems: "center" }}>
          <Button
            label="Delete"
            variant="plain"
            destructive
            icon="trash-outline"
            onPress={() => {
              removeMeal(m.id);
              onClose();
            }}
          />
          <Button label={isToday ? "Log again" : "Log again today"} icon="repeat" variant="secondary" onPress={logAgain} />
        </View>
      }
    >
      {/* Calories */}
      <View style={{ gap: 6 }}>
        <Txt variant="caption" tone="muted">
          {relativeDay(m.date)} at {m.time}
          {m.source === "manual" ? ", entered manually" : m.items.length ? ", AI estimate" : ""}
        </Txt>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <Txt variant="display" num>
            {formatNumber(m.kcal)}
          </Txt>
          <Txt variant="lead" tone="muted">
            kcal
          </Txt>
        </View>
        <Txt variant="caption" tone="muted" num>
          {targets.kcal > 0 ? `${Math.round((m.kcal / targets.kcal) * 100)}% of your ${formatNumber(targets.kcal)} kcal day` : ""}
        </Txt>
      </View>

      <Segmented value={m.meal} onChange={(v) => updateMeal(m.id, { meal: v })} options={MEAL_OPTIONS} />

      {/* Macros */}
      <View style={{ gap: SPACE.md }}>
        <Txt variant="bodyStrong">Where the calories come from</Txt>
        <SplitBar
          parts={[
            { key: "protein", value: split.protein, color: DATA.protein },
            { key: "carbs", value: split.carbs, color: DATA.carbs },
            { key: "fat", value: split.fat, color: DATA.fat },
          ]}
        />
        <View style={styles.macros}>
          <MacroColumn label="Protein" grams={m.protein} share={split.protein} target={targets.protein} color={DATA.protein} />
          <MacroColumn label="Carbs" grams={m.carbs} share={split.carbs} target={targets.carbs} color={DATA.carbs} />
          <MacroColumn label="Fat" grams={m.fat} share={split.fat} target={targets.fat} color={DATA.fat} />
        </View>
        {m.fiber ? (
          <Txt variant="caption" tone="muted" num>
            Fibre {formatNumber(m.fiber)} g. Most adults aim for 25 to 38 g a day.
          </Txt>
        ) : null}
      </View>

      {/* Items */}
      {m.items.length > 0 && (
        <View style={{ gap: 2 }}>
          <Txt variant="bodyStrong" style={{ marginBottom: 6 }}>
            {m.items.length === 1 ? "1 item" : `${m.items.length} items`}
          </Txt>
          {m.items.map((it, i) => (
            <View key={`${it.name}-${i}`} style={[styles.item, { borderTopColor: c.hairline }]}>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "baseline" }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{it.name}</Txt>
                  {it.qty ? (
                    <Txt variant="caption" tone="muted">
                      {it.qty}
                    </Txt>
                  ) : null}
                </View>
                {hasItemNutrition && (
                  <Txt variant="bodyStrong" num>
                    {formatNumber(it.kcal)}
                    <Txt variant="caption" tone="muted">
                      {" "}
                      kcal
                    </Txt>
                  </Txt>
                )}
              </View>
              {hasItemNutrition && (
                <>
                  <Meter value={it.kcal} max={m.kcal} color={DATA.calories} height={4} />
                  <Txt variant="footnote" tone="muted" num>
                    {it.protein} g protein, {it.carbs} g carbs, {it.fat} g fat
                    {m.kcal > 0 ? `. ${Math.round((it.kcal / m.kcal) * 100)}% of this meal` : ""}
                  </Txt>
                </>
              )}
            </View>
          ))}
        </View>
      )}
      <Txt variant="footnote" tone="subtle">
        Estimates are a guide. Portions and recipes vary.
      </Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4 },
  macros: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.lg },
  item: { gap: 6, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
