// "What should I eat?" Meal ideas sized to what's left of today, filtered by
// the user's diet and ranked by their tastes. All on the device (lib/meals.ts),
// so it's instant, works offline and costs no AI tokens.
import { Ionicons } from "@/components/ui/Icon";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Card, IconBadge, IconButton, Notice, Segmented, Sheet, Txt } from "@/components/ui";
import { DATA, readableOnLight, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { addDays, dateKey, formatNumber, fromKey, timeNow } from "@/lib/date";
import { CUISINES, defaultPrefs, Diet, DIETS, FoodPrefs, mealBudget, MEATS, suggestMeals, Suggestion } from "@/lib/meals";
import { MealType, useStore } from "@/lib/store";
import { Draft, DraftReview } from "./composer/DraftReview";
import { MEAL_OPTIONS, mealForNow } from "./meal-time";

/** A round choice chip: one of several (radio) or any of several (checkbox). */
function Choice({ label, hint, selected, onPress, multi }: { label: string; hint?: string; selected: boolean; onPress: () => void; multi?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multi ? "checkbox" : "radio"}
      accessibilityState={{ checked: selected }} aria-checked={selected}
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      style={({ pressed }) => [
        styles.choice,
        {
          backgroundColor: selected ? c.primary : c.surface,
          borderColor: selected ? c.primary : c.hairline,
        },
        pressed && { transform: [{ scale: 0.96 }] },
      ]}
    >
      {multi && selected && <Ionicons name="checkmark" size={15} color={c.onPrimary} />}
      <Txt variant="captionStrong" style={{ color: selected ? c.onPrimary : c.ink }}>
        {label}
      </Txt>
    </Pressable>
  );
}

function DietChoices({ value, onChange }: { value: Diet | null; onChange: (d: Diet) => void }) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup">
      {DIETS.map((d) => (
        <Choice key={d.value} label={d.label} hint={d.hint} selected={value === d.value} onPress={() => onChange(d.value)} />
      ))}
    </View>
  );
}

function PrefsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const prefs = useStore((s) => s.foodPrefs);
  const setPrefs = useStore((s) => s.setFoodPrefs);
  const hideIdea = useStore((s) => s.hideIdea);
  if (!prefs) return null;
  const update = (patch: Partial<FoodPrefs>) => setPrefs({ ...prefs, ...patch });
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const dietHint = DIETS.find((d) => d.value === prefs.diet)?.hint;

  return (
    <Sheet visible={visible} onClose={onClose} title="Food preferences" footer={<Button label="Done" full size="lg" onPress={onClose} />}>
      <View style={{ gap: SPACE.xs }}>
        <Txt variant="bodyStrong">How do you eat?</Txt>
        <DietChoices value={prefs.diet} onChange={(diet) => update({ diet })} />
        {dietHint && (
          <Txt variant="caption" tone="muted">
            {dietHint}.
          </Txt>
        )}
      </View>
      {prefs.diet === "nonveg" && (
        <View style={{ gap: SPACE.xs }}>
          <Txt variant="bodyStrong">Which do you eat?</Txt>
          <View style={styles.choices}>
            {MEATS.map((m) => (
              <Choice key={m.value} multi label={m.label} selected={prefs.meats.includes(m.value)} onPress={() => update({ meats: toggle(prefs.meats, m.value) })} />
            ))}
          </View>
          <Txt variant="caption" tone="muted">
            Eggs are always included. Ideas with a meat you don’t pick won’t be shown.
          </Txt>
        </View>
      )}
      <View style={{ gap: SPACE.xs }}>
        <Txt variant="bodyStrong">Food you enjoy most</Txt>
        <View style={styles.choices}>
          {CUISINES.map((cu) => (
            <Choice key={cu.value} multi label={cu.label} selected={prefs.cuisines.includes(cu.value)} onPress={() => update({ cuisines: toggle(prefs.cuisines, cu.value) })} />
          ))}
        </View>
        <Txt variant="caption" tone="muted">
          These come first. Leave all off to mix everything.
        </Txt>
      </View>
      {prefs.hidden.length > 0 && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
            {prefs.hidden.length === 1 ? "1 idea is" : `${prefs.hidden.length} ideas are`} hidden with “Not for me”.
          </Txt>
          <Button label="Show again" variant="plain" size="sm" onPress={() => hideIdea(null)} />
        </View>
      )}
    </Sheet>
  );
}

function IdeaRow({ s, onLog, onEdit, onHide }: { s: Suggestion; onLog: () => void; onEdit: () => void; onHide: () => void }) {
  const { c, scheme } = useTheme();
  // The soft chart colours are too pale for small text on white.
  const tint = (color: string) => (scheme === "dark" ? color : readableOnLight(color, 4.6));
  return (
    <View style={[styles.idea, { borderTopColor: c.hairline }]}>
      <View style={{ flex: 1, gap: 3 }}>
        <Txt variant="bodyStrong">{s.idea.name}</Txt>
        <Txt variant="caption" tone="muted">
          {s.items.map((i) => `${i.name.replace(/, .*$/, "")} ${i.qty}`).join(", ")}
        </Txt>
        <View style={{ flexDirection: "row", gap: 12, marginTop: 2 }}>
          <Txt variant="captionStrong" num style={{ color: tint(DATA.calories) }}>
            {formatNumber(s.kcal)} kcal
          </Txt>
          <Txt variant="captionStrong" num style={{ color: tint(DATA.protein) }}>
            {s.protein} g protein
          </Txt>
        </View>
      </View>
      <View style={{ alignItems: "flex-end", gap: 6 }}>
        <Button label="Log" icon="add" variant="secondary" size="sm" onPress={onLog} accessibilityLabel={`Log ${s.idea.name}, ${s.kcal} kcal`} />
        <Button label="Edit" variant="plain" size="sm" onPress={onEdit} accessibilityLabel={`Edit suggested meal ${s.idea.name}`} />
        <IconButton icon="eye-off-outline" label={`Not for me: hide ${s.idea.name}`} tone="plain" size={32} onPress={onHide} />
      </View>
    </View>
  );
}

export function MealIdeas({ date }: { date: string }) {
  const prefs = useStore((s) => s.foodPrefs);
  const setPrefs = useStore((s) => s.setFoodPrefs);
  const hideIdea = useStore((s) => s.hideIdea);
  const meals = useStore((s) => s.meals);
  const targets = useStore((s) => s.targets);
  const addMeal = useStore((s) => s.addMeal);
  const removeMeal = useStore((s) => s.removeMeal);

  const [meal, setMeal] = useState<MealType>(mealForNow());
  const [round, setRound] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [logged, setLogged] = useState<{ id: string; name: string; meal: MealType } | null>(null);

  const today = useMemo(() => meals.filter((m) => m.date === date), [meals, date]);
  const budget = useMemo(() => mealBudget(meal, targets, today, mealForNow()), [meal, targets, today]);
  const ideas = useMemo(() => {
    if (!prefs) return [];
    const since = dateKey(addDays(fromKey(date), -3));
    const recent = meals.filter((m) => m.date >= since && m.date <= date).map((m) => m.name);
    return suggestMeals({ meal, budget, prefs, recent, seed: `${date}:${round}` });
  }, [prefs, meals, meal, budget, date, round]);

  if (!prefs) {
    return (
      <Card>
        <Header />
        <Txt tone="muted" style={{ marginBottom: SPACE.md }}>
          Get meal ideas sized to the calories and protein you have left today. First, how do you eat?
        </Txt>
        <DietChoices value={null} onChange={(d) => setPrefs(defaultPrefs(d))} />
      </Card>
    );
  }

  const draftFor = ({ idea, items, kcal, protein, carbs, fat, fiber }: Suggestion): Draft =>
    ({ name: idea.name, meal, items, kcal, protein, carbs, fat, fiber, source: "suggestion" });

  const log = ({ name, meal, items, kcal, protein, carbs, fat, fiber, source }: Draft) => {
    const before = new Set(useStore.getState().meals.map((m) => m.id));
    addMeal({ date, time: timeNow(), meal, name, items, kcal, protein, carbs, fat, fiber, source });
    const added = useStore.getState().meals.find((m) => !before.has(m.id));
    if (added) setLogged({ id: added.id, name, meal });
  };

  return (
    <Card>
      <Header onEdit={() => setEditing(true)} />
      <Segmented value={meal} onChange={(m) => { setMeal(m); setLogged(null); }} options={MEAL_OPTIONS} fill />
      <Txt variant="caption" tone="muted" style={{ marginTop: SPACE.md }} num>
        {budget.full
          ? "You’ve reached today’s calories. If you’re still hungry, these are light."
          : `Aim for about ${formatNumber(budget.kcal)} kcal and ${budget.protein} g protein at ${meal}, from the ${formatNumber(budget.leftKcal)} kcal left today.`}
      </Txt>

      {ideas.length === 0 ? (
        <Txt tone="muted" style={{ marginTop: SPACE.md }}>
          No ideas match your choices. Pick more meats or show hidden ideas in your food preferences.
        </Txt>
      ) : (
        <View style={{ marginTop: SPACE.sm }}>
          {ideas.map((s) => (
            <IdeaRow key={s.idea.id} s={s} onLog={() => log(draftFor(s))} onEdit={() => setDraft(draftFor(s))} onHide={() => hideIdea(s.idea.id)} />
          ))}
        </View>
      )}

      {logged ? (
        <View style={{ marginTop: SPACE.md }}>
          <Notice
            lines={1}
            action={
              <Button
                label="Undo"
                variant="plain"
                size="sm"
                onPress={() => {
                  removeMeal(logged.id);
                  setLogged(null);
                }}
              />
            }
          >
            Added {logged.name} to {logged.meal}
          </Notice>
        </View>
      ) : (
        <Button label="Show other ideas" icon="shuffle" variant="plain" size="sm" onPress={() => setRound(round + 1)} style={{ alignSelf: "flex-start", marginTop: SPACE.sm }} />
      )}

      <PrefsSheet visible={editing} onClose={() => setEditing(false)} />
      {draft && (
        <Sheet visible title="Review suggested meal" onClose={() => setDraft(null)}>
          <DraftReview draft={draft} onChange={setDraft} onSave={() => { log(draft); setDraft(null); }} onReset={() => setDraft(null)} resetLabel="Cancel" />
        </Sheet>
      )}
    </Card>
  );
}

function Header({ onEdit }: { onEdit?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.head}>
      <IconBadge icon="restaurant" color={c.primary} />
      <Txt variant="tagline" style={{ flex: 1 }}>
        Meal ideas
      </Txt>
      {onEdit && <IconButton icon="options-outline" label="Food preferences" size={36} onPress={onEdit} />}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: SPACE.md },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 40 },
  idea: { flexDirection: "row", gap: 12, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
