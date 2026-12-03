import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { MealDetail } from "@/components/food/MealDetail";

import {
  Button,
  Card,
  Cell,
  EmptyState,
  Field,
  Grid,
  IconButton,
  Meter,
  Screen,
  SectionTitle,
  Segmented,
  Sheet,
  SplitBar,
  Stat,
  Txt,
} from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { ParsedFood, parseFood } from "@/lib/api";
import { addDays, dateKey, formatNumber, fromKey, relativeDay, timeNow, todayKey } from "@/lib/date";
import { dayTotals, FoodEntry, macroSplit, MEAL_TYPES, MealType, useStore } from "@/lib/store";

const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({ value: m, label: m.charAt(0).toUpperCase() + m.slice(1) }));

const EXAMPLES = ["2 eggs, toast and a coffee with milk", "Chicken biryani, 1 plate, and raita", "Masala dosa with sambar", "Greek yogurt with banana"];

function mealForNow(): MealType {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 22) return "dinner";
  return "snack";
}

function Macro({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  return (
    <View style={{ flex: 1, minWidth: 90, gap: 6 }}>
      <Stat value={formatNumber(value)} unit={`/ ${formatNumber(target)} g`} label={label} color={color} size="metricSm" />
      <Meter value={value} max={target} color={color} height={6} />
    </View>
  );
}

export default function Eat() {
  const { c } = useTheme();
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const addMeal = useStore((s) => s.addMeal);
  const [open, setOpen] = useState<FoodEntry | null>(null);

  const [date, setDate] = useState(todayKey());
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<(ParsedFood & { meal: MealType }) | null>(null);
  const [manual, setManual] = useState(false);
  const [m, setM] = useState({ name: "", kcal: "", protein: "", carbs: "", fat: "", meal: mealForNow() as MealType });

  const dayMeals = useMemo(() => meals.filter((x) => x.date === date), [meals, date]);
  const totals = useMemo(() => dayTotals(dayMeals), [dayMeals]);
  const split = macroSplit(totals);
  const isToday = date === todayKey();

  const analyse = async () => {
    const q = text.trim();
    if (!q) return setError("Describe what you ate first.");
    setBusy(true);
    setError("");
    try {
      const parsed = await parseFood(q);
      setDraft({ ...parsed, meal: isToday ? parsed.meal : mealForNow() });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't work that out.");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!draft) return;
    addMeal({
      date,
      time: timeNow(),
      meal: draft.meal,
      name: draft.name,
      items: draft.items,
      kcal: draft.kcal,
      protein: draft.protein,
      carbs: draft.carbs,
      fat: draft.fat,
      fiber: draft.fiber,
      source: "ai",
    });
    setDraft(null);
    setText("");
  };

  const saveManual = () => {
    const n = (s: string) => Math.max(0, Math.round(parseFloat(s) || 0));
    if (!m.name.trim()) return;
    addMeal({ date, time: timeNow(), meal: m.meal, name: m.name.trim(), items: [], kcal: n(m.kcal), protein: n(m.protein), carbs: n(m.carbs), fat: n(m.fat), source: "manual" });
    setManual(false);
    setM({ name: "", kcal: "", protein: "", carbs: "", fat: "", meal: mealForNow() });
  };

  const shiftDay = (delta: number) => setDate(dateKey(addDays(fromKey(date), delta)));

  return (
    <Screen
      title="Eat"
      subtitle={relativeDay(date)}
      action={
        <View style={{ flexDirection: "row", gap: 8 }}>
          <IconButton icon="chevron-back" label="Previous day" size={36} onPress={() => shiftDay(-1)} />
          {!isToday && <IconButton icon="chevron-forward" label="Next day" size={36} onPress={() => shiftDay(1)} />}
        </View>
      }
    >
      <Grid>
        <Cell>
          <View style={{ gap: SPACE.lg }}>
            {/* ── Totals ── */}
            <Card>
              <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginBottom: SPACE.sm }}>
                <Stat value={formatNumber(totals.kcal)} unit={`of ${formatNumber(targets.kcal)} kcal`} label="Eaten" color={DATA.calories} />
                <Txt variant="caption" tone="muted" num>
                  {totals.kcal <= targets.kcal
                    ? `${formatNumber(targets.kcal - totals.kcal)} left`
                    : `${formatNumber(totals.kcal - targets.kcal)} over`}
                </Txt>
              </View>
              <Meter value={totals.kcal} max={targets.kcal} color={DATA.calories} height={12} />
              <View style={styles.macros}>
                <Macro label="Protein" value={totals.protein} target={targets.protein} color={DATA.protein} />
                <Macro label="Carbs" value={totals.carbs} target={targets.carbs} color={DATA.carbs} />
                <Macro label="Fat" value={totals.fat} target={targets.fat} color={DATA.fat} />
              </View>
              {totals.kcal > 0 && (
                <View style={{ gap: 8, marginTop: SPACE.lg }}>
                  <SplitBar
                    height={8}
                    parts={[
                      { key: "p", value: split.protein, color: DATA.protein },
                      { key: "c", value: split.carbs, color: DATA.carbs },
                      { key: "f", value: split.fat, color: DATA.fat },
                    ]}
                  />
                  <Txt variant="footnote" tone="muted" num>
                    Calories from protein {Math.round(split.protein * 100)}%, carbs {Math.round(split.carbs * 100)}%, fat {Math.round(split.fat * 100)}%
                    {totals.fiber ? `. Fibre ${formatNumber(totals.fiber)} g` : ""}
                  </Txt>
                </View>
              )}
            </Card>

            {/* ── Composer ── */}
            <Card>
              <SectionTitle title="What did you eat?" detail="Write it the way you’d say it. Amounts make the estimate better." />
              {draft ? (
                <View style={{ gap: SPACE.md }}>
                  <View style={[styles.draft, { backgroundColor: c.canvas }]}>
                    <Txt variant="bodyStrong">{draft.name}</Txt>
                    {draft.items.length > 0 && (
                      <View style={{ gap: 6, marginTop: 4 }}>
                        {draft.items.map((it, i) => (
                          <View key={`${it.name}-${i}`} style={styles.draftItem}>
                            <View style={{ flex: 1 }}>
                              <Txt variant="caption">{it.name}</Txt>
                              {it.qty ? (
                                <Txt variant="footnote" tone="muted">
                                  {it.qty}
                                </Txt>
                              ) : null}
                            </View>
                            <Txt variant="caption" tone="muted" num>
                              {it.protein} P, {it.carbs} C, {it.fat} F
                            </Txt>
                            <Txt variant="captionStrong" num style={{ minWidth: 64, textAlign: "right" }}>
                              {formatNumber(it.kcal)} kcal
                            </Txt>
                          </View>
                        ))}
                      </View>
                    )}
                    <View style={styles.draftStats}>
                      <Stat value={formatNumber(draft.kcal)} unit="kcal" label="Calories" color={DATA.calories} size="metricSm" />
                      <Stat value={String(draft.protein)} unit="g" label="Protein" color={DATA.protein} size="metricSm" />
                      <Stat value={String(draft.carbs)} unit="g" label="Carbs" color={DATA.carbs} size="metricSm" />
                      <Stat value={String(draft.fat)} unit="g" label="Fat" color={DATA.fat} size="metricSm" />
                    </View>
                    <Txt variant="footnote" tone="subtle">
                      AI estimate. Portion sizes vary, so treat it as a guide.
                    </Txt>
                  </View>
                  <Segmented value={draft.meal} onChange={(v) => setDraft({ ...draft, meal: v })} options={MEAL_OPTIONS} />
                  <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                    <Button label={`Add to ${draft.meal}`} onPress={save} />
                    <Button label="Change description" variant="pearl" onPress={() => setDraft(null)} />
                  </View>
                </View>
              ) : (
                <View style={{ gap: SPACE.md }}>
                  <Field
                    value={text}
                    onChangeText={(t) => {
                      setText(t);
                      setError("");
                    }}
                    placeholder="e.g. 2 chapatis with dal and a bowl of curd"
                    multiline
                    style={{ minHeight: 72, textAlignVertical: "top" }}
                    error={error}
                    onSubmitEditing={analyse}
                    blurOnSubmit
                  />
                  {!text && (
                    <View style={styles.examples}>
                      {EXAMPLES.map((e) => (
                        <Button key={e} label={e} variant="pearl" size="sm" onPress={() => setText(e)} />
                      ))}
                    </View>
                  )}
                  <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <Button label="Estimate calories" icon="sparkles" onPress={analyse} loading={busy} disabled={!text.trim()} />
                    <Button label="Enter manually" variant="plain" onPress={() => setManual(true)} />
                  </View>
                </View>
              )}
            </Card>
          </View>
        </Cell>

        {/* ── Meals ── */}
        <Cell>
          <Card>
            <SectionTitle title="Meals" detail={dayMeals.length ? `${dayMeals.length} logged ${isToday ? "today" : "this day"}` : undefined} />
            {dayMeals.length === 0 ? (
              <EmptyState icon="restaurant-outline" title="Nothing logged" body={isToday ? "Your meals for today show up here, grouped by breakfast, lunch, dinner and snacks." : "No meals were logged on this day."} />
            ) : (
              <View style={{ gap: SPACE.lg }}>
                {MEAL_TYPES.map((type) => {
                  const list = dayMeals.filter((x) => x.meal === type);
                  if (!list.length) return null;
                  const kcal = list.reduce((a, x) => a + x.kcal, 0);
                  return (
                    <View key={type} style={{ gap: 4 }}>
                      <View style={styles.groupHead}>
                        <Txt variant="captionStrong" tone="muted" style={{ textTransform: "capitalize" }}>
                          {type}
                        </Txt>
                        <Txt variant="captionStrong" tone="muted" num>
                          {formatNumber(kcal)} kcal{totals.kcal > 0 ? `, ${Math.round((kcal / totals.kcal) * 100)}% of the day` : ""}
                        </Txt>
                      </View>
                      {list.map((x) => (
                        <Pressable
                          key={x.id}
                          onPress={() => setOpen(x)}
                          accessibilityRole="button"
                          accessibilityLabel={`${x.name}, ${x.kcal} kcal. Show breakdown`}
                          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                            styles.entry,
                            { borderTopColor: c.hairline },
                            hovered && { backgroundColor: c.canvas },
                            pressed && { opacity: 0.6 },
                          ]}
                        >
                          <View style={{ flex: 1, gap: 2 }}>
                            <Txt variant="bodyStrong">{x.name}</Txt>
                            <Txt variant="caption" tone="muted" num numberOfLines={1}>
                              {x.time}
                              {x.items.length ? `, ${x.items.map((i) => i.name).join(", ")}` : ""}
                            </Txt>
                            <View style={{ maxWidth: 180, marginTop: 4 }}>
                              <SplitBar
                                height={4}
                                parts={[
                                  { key: "p", value: x.protein * 4, color: DATA.protein },
                                  { key: "c", value: x.carbs * 4, color: DATA.carbs },
                                  { key: "f", value: x.fat * 9, color: DATA.fat },
                                ]}
                              />
                            </View>
                          </View>
                          <Txt variant="bodyStrong" num>
                            {formatNumber(x.kcal)}
                          </Txt>
                          <Ionicons name="chevron-forward" size={18} color={c.inkSubtle} />
                        </Pressable>
                      ))}
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        </Cell>
      </Grid>

      <MealDetail meal={open} onClose={() => setOpen(null)} />

      <Sheet
        visible={manual}
        onClose={() => setManual(false)}
        title="Add food manually"
        footer={<Button label={`Add to ${m.meal}`} full size="lg" onPress={saveManual} disabled={!m.name.trim()} />}
      >
        <Field label="Food" value={m.name} onChangeText={(v) => setM({ ...m, name: v })} placeholder="Protein shake" autoFocus />
        <Segmented value={m.meal} onChange={(v) => setM({ ...m, meal: v })} options={MEAL_OPTIONS} />
        <View style={styles.manualGrid}>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  macros: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.lg, marginTop: SPACE.lg },
  draft: { borderRadius: 14, padding: SPACE.md, gap: 8 },
  draftStats: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.lg, marginTop: 4 },
  examples: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  groupHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
  entry: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 10, borderTopWidth: StyleSheet.hairlineWidth },
  draftItem: { flexDirection: "row", alignItems: "center", gap: 12 },
  manualGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});
