import { useState } from "react";
import { View } from "react-native";

import { Button, Field, Row, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import type { LiftLine } from "@/lib/chat-workout";

const FIELDS = [
  { key: "sets", label: "Sets", min: 1, max: 20 },
  { key: "reps", label: "Reps", min: 1, max: 100 },
  { key: "kg", label: "Weight (kg)", min: 0, max: 1000 },
] as const;

type LiftForm = Record<keyof LiftLine, string>;
const asNumber = (value: string) => Number(value.trim().replace(",", "."));

export function LiftDraft({ lifts, onSave, onClose }: { lifts: LiftLine[]; onSave: (lifts: LiftLine[]) => void; onClose: () => void }) {
  const [rows, setRows] = useState<LiftForm[]>(() => lifts.map((lift) => ({
    name: lift.name, sets: String(lift.sets), reps: String(lift.reps), kg: String(lift.kg),
  })));
  const valid = rows.length > 0 && rows.every((row) => row.name.trim() && FIELDS.every(({ key, min, max }) => {
    const number = asNumber(row[key]);
    return number >= min && number <= max && (key === "kg" || Number.isInteger(number));
  }));
  const edit = (index: number, key: keyof LiftForm, value: string) => setRows((old) => old.map((row, i) => i === index ? { ...row, [key]: value } : row));

  return (
    <Sheet visible title="Edit workout" onClose={onClose} footer={
      <Button full label="Apply workout edits" disabled={!valid} onPress={() => {
        if (!valid) return;
        onSave(rows.map(({ name, sets, reps, kg }) => ({ name: name.trim(), sets: asNumber(sets), reps: asNumber(reps), kg: asNumber(kg) })));
      }} />
    }>
      {rows.map((row, i) => (
        <View key={i} style={{ gap: SPACE.sm }}>
          <Txt variant="captionStrong">Exercise {i + 1}</Txt>
          <Field label="Exercise name" value={row.name} maxLength={80} onChangeText={(value) => edit(i, "name", value)} />
          <Row gap={SPACE.sm} wrap>
            {FIELDS.map(({ key, label }) => (
              <View key={key} style={{ flex: 1, minWidth: 72 }}>
                <Field label={label} value={row[key]} maxLength={7} keyboardType={key === "kg" ? "decimal-pad" : "number-pad"} onChangeText={(value) => edit(i, key, value)} />
              </View>
            ))}
          </Row>
          <Button label="Remove exercise" variant="plain" size="sm" onPress={() => setRows((old) => old.filter((_, j) => i !== j))} />
        </View>
      ))}
      <Button label="Add exercise" icon="add" variant="secondary" disabled={rows.length >= 20} onPress={() => setRows((old) => [...old, { name: "", sets: "3", reps: "10", kg: "0" }])} />
    </Sheet>
  );
}
