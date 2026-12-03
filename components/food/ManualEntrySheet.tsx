// "Add food manually": name, meal and numbers typed in by hand.
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Field, Segmented, Sheet } from "@/components/ui";
import { timeNow } from "@/lib/date";
import { MealType, useStore } from "@/lib/store";
import { MEAL_OPTIONS, mealForNow } from "./meal-time";

const empty = () => ({ name: "", kcal: "", protein: "", carbs: "", fat: "", meal: mealForNow() as MealType });

export function ManualEntrySheet({ date, visible, onClose }: { date: string; visible: boolean; onClose: () => void }) {
  const addMeal = useStore((s) => s.addMeal);
  const [m, setM] = useState(empty);

  const save = () => {
    const n = (s: string) => Math.max(0, Math.round(parseFloat(s) || 0));
    if (!m.name.trim()) return;
    addMeal({ date, time: timeNow(), meal: m.meal, name: m.name.trim(), items: [], kcal: n(m.kcal), protein: n(m.protein), carbs: n(m.carbs), fat: n(m.fat), source: "manual" });
    onClose();
    setM(empty());
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Add food manually"
      footer={<Button label={`Add to ${m.meal}`} full size="lg" onPress={save} disabled={!m.name.trim()} />}
    >
      <Field label="Food" value={m.name} onChangeText={(v) => setM({ ...m, name: v })} placeholder="Protein shake" autoFocus />
      <Segmented value={m.meal} onChange={(v) => setM({ ...m, meal: v })} options={MEAL_OPTIONS} />
      <View style={styles.grid}>
        {(["kcal", "protein", "carbs", "fat"] as const).map((k) => (
          <View key={k} style={{ flexBasis: "46%", flexGrow: 1 }}>
            <Field
              label={k === "kcal" ? "Calories" : k.charAt(0).toUpperCase() + k.slice(1)}
              unit={k === "kcal" ? "kcal" : "g"}
              value={m[k]}
              onChangeText={(v) => setM({ ...m, [k]: v })}
              keyboardType="number-pad"
              placeholder="0"
            />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});
