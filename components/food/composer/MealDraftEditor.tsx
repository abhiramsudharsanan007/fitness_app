import { useState } from "react";
import { View } from "react-native";

import { Button, Field, Row, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import type { FoodItem } from "@/lib/store";

const NUTRIENTS = [
  { key: "kcal", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
] as const;

type ItemForm = Record<"name" | "qty" | typeof NUTRIENTS[number]["key"], string>;
const itemForm = (item?: FoodItem): ItemForm => ({
  name: item?.name ?? "", qty: item?.qty ?? "", kcal: String(item?.kcal ?? 0),
  protein: String(item?.protein ?? 0), carbs: String(item?.carbs ?? 0),
  fat: String(item?.fat ?? 0), fiber: String(item?.fiber ?? 0),
});
const number = (value: string) => Number(value.trim().replace(",", "."));

export function MealDraftEditor({
  name, items, onApply, onCancel,
}: {
  name: string;
  items: FoodItem[];
  onApply: (name: string, items: FoodItem[]) => void;
  onCancel: () => void;
}) {
  const [mealName, setMealName] = useState(name);
  const [foods, setFoods] = useState(items);
  const [editor, setEditor] = useState<{ index: number; form: ItemForm } | null>(null);

  if (editor) {
    const { index, form } = editor;
    const update = (key: keyof ItemForm, value: string) => setEditor({ index, form: { ...form, [key]: value } });
    const valid = form.name.trim() && NUTRIENTS.every(({ key }) => Number.isFinite(number(form[key])) && number(form[key]) >= 0);
    const save = () => {
      if (!valid) return;
      const item: FoodItem = {
        name: form.name.trim(), qty: form.qty.trim(),
        kcal: number(form.kcal), protein: number(form.protein), carbs: number(form.carbs), fat: number(form.fat), fiber: number(form.fiber),
      };
      setFoods(index === foods.length ? [...foods, item] : foods.map((food, i) => i === index ? item : food));
      setEditor(null);
    };
    return (
      <View style={{ gap: SPACE.sm }}>
        <Field label="Food name" value={form.name} onChangeText={(value) => update("name", value)} maxLength={100} />
        <Field label="Portion" value={form.qty} onChangeText={(value) => update("qty", value)} placeholder="e.g. 1 bowl or 150 g" maxLength={80} />
        <Txt variant="caption" tone="muted">Enter the nutrition for the portion shown above.</Txt>
        <Row gap={SPACE.sm} wrap>
          {NUTRIENTS.map(({ key, label, unit }) => (
            <View key={key} style={{ flex: 1, minWidth: 112 }}>
              <Field label={label} value={form[key]} onChangeText={(value) => update(key, value)} keyboardType="decimal-pad" unit={unit} maxLength={9} />
            </View>
          ))}
        </Row>
        <Row gap={SPACE.sm} wrap>
          <Button label="Save item" onPress={save} disabled={!valid} />
          <Button label="Cancel item edit" variant="plain" onPress={() => setEditor(null)} />
        </Row>
      </View>
    );
  }

  return (
    <View style={{ gap: SPACE.sm }}>
      <Field label="Meal name" value={mealName} onChangeText={setMealName} maxLength={100} />
      {foods.map((food, index) => (
        <Row key={index} gap={SPACE.sm} wrap>
          <Txt variant="captionStrong" style={{ flex: 1, minWidth: 90 }}>{food.name}{food.qty ? ` · ${food.qty}` : ""}</Txt>
          <Button label="Edit" accessibilityLabel={`Edit ${food.name}`} variant="secondary" size="sm" onPress={() => setEditor({ index, form: itemForm(food) })} />
          <Button label="Remove" accessibilityLabel={`Remove ${food.name}`} variant="plain" size="sm" onPress={() => setFoods(foods.filter((_, i) => i !== index))} />
        </Row>
      ))}
      <Button label="Add item" icon="add" variant="plain" onPress={() => setEditor({ index: foods.length, form: itemForm() })} />
      <Row gap={SPACE.sm} wrap>
        <Button label="Apply meal edits" disabled={!mealName.trim() || !foods.length} onPress={() => onApply(mealName.trim(), foods)} />
        <Button label="Cancel meal edits" variant="plain" onPress={onCancel} />
      </Row>
    </View>
  );
}
