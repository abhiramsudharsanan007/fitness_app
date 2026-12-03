import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button, Field, Segmented, Sheet, Txt } from "@/components/ui";
import { relativeDay, todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";

export type QuickKind = "steps" | "sleep" | "weight" | "water" | "active";

const CONFIG: Record<QuickKind, { title: string; label: string; unit: string; placeholder: string; keyboard: "number-pad" | "decimal-pad"; min: number; max: number }> = {
  steps: { title: "Log steps", label: "Steps today", unit: "steps", placeholder: "6500", keyboard: "number-pad", min: 0, max: 100000 },
  sleep: { title: "Log sleep", label: "Hours slept last night", unit: "hours", placeholder: "7.5", keyboard: "decimal-pad", min: 0, max: 24 },
  weight: { title: "Log weight", label: "Weight this morning", unit: "kg", placeholder: "72.4", keyboard: "decimal-pad", min: 30, max: 300 },
  active: { title: "Log activity", label: "Active minutes today", unit: "min", placeholder: "30", keyboard: "number-pad", min: 0, max: 600 },
  water: { title: "Add water", label: "Amount", unit: "ml", placeholder: "500", keyboard: "number-pad", min: 1, max: 5000 },
};

const EDIT_TITLE: Record<QuickKind, string> = { steps: "Steps", sleep: "Sleep", weight: "Weight", active: "Exercise", water: "Water" };
const EDIT_LABEL: Record<QuickKind, string> = { steps: "Steps", sleep: "Hours slept", weight: "Weight", active: "Active minutes", water: "Total for the day" };

const WATER_PRESETS = [
  { value: 150, label: "150 ml" },
  { value: 250, label: "250 ml glass" },
  { value: 500, label: "500 ml bottle" },
  { value: 750, label: "750 ml" },
];

/**
 * Log or correct one value. Without `date` it logs today (water adds to the
 * day); with a date it edits that day (water sets the day's total).
 */
export function QuickLog({ kind, onClose, date }: { kind: QuickKind | null; onClose: () => void; date?: string }) {
  const key = date ?? todayKey();
  const editing = !!date;
  const day = useStore((s) => s.days[key]);
  const weight = useStore((s) => (date ? s.weights.find((w) => w.date === date)?.kg : s.profile.weight));
  const updateDay = useStore((s) => s.updateDay);
  const logWeight = useStore((s) => s.logWeight);
  const addWater = useStore((s) => s.addWater);

  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    if (kind === "steps") setValue(day?.steps ? String(day.steps) : "");
    else if (kind === "sleep") setValue(day?.sleepHours ? String(day.sleepHours) : "");
    else if (kind === "active") setValue(day?.activeMinutes ? String(day.activeMinutes) : "");
    else if (kind === "weight") setValue(weight ? String(weight) : "");
    else setValue(editing && day?.waterMl ? String(day.waterMl) : "250");
    // Only reset when the sheet opens for a kind.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  if (!kind) return null;
  const cfg = CONFIG[kind];

  const save = () => {
    const n = parseFloat(value.replace(",", "."));
    if (!Number.isFinite(n) || n < cfg.min || n > cfg.max) {
      return setError(`Enter a number between ${cfg.min} and ${cfg.max.toLocaleString()}.`);
    }
    if (kind === "steps") updateDay(key, { steps: Math.round(n) });
    if (kind === "sleep") updateDay(key, { sleepHours: Math.round(n * 4) / 4 });
    if (kind === "weight") logWeight(Math.round(n * 10) / 10, key);
    if (kind === "water") {
      if (editing) updateDay(key, { waterMl: Math.round(n) });
      else addWater(Math.round(n));
    }
    if (kind === "active") updateDay(key, { activeMinutes: Math.round(n) });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={editing ? EDIT_TITLE[kind] + " on " + relativeDay(key) : cfg.title}
      footer={<Button label={kind === "water" && !editing ? "Add water" : "Save"} onPress={save} full size="lg" />}
    >
      {kind === "water" && !editing && (
        <Segmented
          value={Number(value)}
          onChange={(v) => setValue(String(v))}
          options={WATER_PRESETS}
        />
      )}
      <Field
        label={editing ? EDIT_LABEL[kind] : cfg.label}
        value={value}
        onChangeText={(t) => {
          setValue(t);
          setError("");
        }}
        keyboardType={cfg.keyboard}
        placeholder={cfg.placeholder}
        unit={cfg.unit}
        large
        autoFocus
        error={error}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      {kind === "active" && (
        <Txt variant="caption" tone="muted">
          Walks, sport, cycling, yoga: anything outside a workout you logged in Train. Logged workouts count toward the Exercise ring on their own.
        </Txt>
      )}
      {kind === "steps" && (
        <View>
          <Txt variant="caption" tone="muted">
            Copy the number from your phone’s step counter or watch.
          </Txt>
        </View>
      )}
    </Sheet>
  );
}
