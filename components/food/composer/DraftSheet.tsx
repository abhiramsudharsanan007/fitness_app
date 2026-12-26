// Review step: an estimated or suggested meal before anything is saved. The
// photo and one big calorie number first, then how much of it was eaten, what
// it's made of, and two ways to correct it: in words (AI) or by hand.
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Divided, Field, IconButton, Notice, Row, Segmented, Sheet, Stat, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useTween } from "@/hooks/use-tween";
import { fixFood, ParsedFood } from "@/lib/api";
import { formatNumber } from "@/lib/date";
import { hasNutritionTargets } from "@/lib/health";
import { canServe, SERVING_STEP, withItems, withServings } from "@/lib/meal-draft";
import { FoodItem, MealType, useStore } from "@/lib/store";
import { MEAL_OPTIONS } from "../meal-time";
import { MealDraftEditor } from "./MealDraftEditor";

export type Draft = Omit<ParsedFood, "items"> & {
  items: FoodItem[];
  meal: MealType;
  source: "ai" | "photo" | "suggestion";
  photoUri?: string;
  /** Portions of the estimate eaten (1 = all of it, as estimated). */
  servings?: number;
};

const FROM = { photo: "Estimated from your photo", ai: "Estimated from your description", suggestion: "Suggested meal" };

export function DraftSheet({
  title = "Review meal",
  draft,
  onChange,
  onSave,
  onClose,
  onDiscard,
}: {
  title?: string;
  draft: Draft;
  onChange: (d: Draft) => void;
  onSave: () => void;
  onClose: () => void;
  /** Throw the estimate away. Without it, closing does that. */
  onDiscard?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [fixing, setFixing] = useState(false);

  if (editing) {
    return (
      <Sheet visible title="Edit portions and nutrition" onClose={() => setEditing(false)}>
        <MealDraftEditor
          name={draft.name}
          items={draft.items}
          onCancel={() => setEditing(false)}
          onApply={(name, items) => {
            onChange({ ...withItems(draft, items), name });
            setEditing(false);
          }}
        />
      </Sheet>
    );
  }
  return (
    <Sheet
      visible
      title={title}
      onClose={onClose}
      footer={
        <Row gap={10}>
          <Button label={onDiscard ? "Discard" : "Cancel"} variant="plain" onPress={onDiscard ?? onClose} />
          <Button label={`Add to ${draft.meal}`} size="lg" onPress={onSave} disabled={fixing} style={{ flex: 1 }} />
        </Row>
      }
    >
      {draft.photoUri ? <Image source={{ uri: draft.photoUri }} style={styles.photo} contentFit="cover" accessibilityLabel={`Your photo of ${draft.name}`} /> : null}
      <Summary draft={draft} busy={fixing} onChange={onChange} />
      <Segmented fill value={draft.meal} onChange={(meal) => onChange({ ...draft, meal })} options={MEAL_OPTIONS} />
      <Items items={draft.items} />
      {draft.source !== "suggestion" && <FixInWords draft={draft} busy={fixing} onBusy={setFixing} onChange={onChange} />}
      <Button label="Edit portions and nutrition" icon="create-outline" variant="secondary" disabled={fixing} onPress={() => setEditing(true)} />
      <Txt variant="footnote" tone="subtle">
        {FROM[draft.source]}. Estimates are a guide: check the portions before adding it.
      </Txt>
    </Sheet>
  );
}

function Summary({ draft, busy, onChange }: { draft: Draft; busy: boolean; onChange: (d: Draft) => void }) {
  const { c } = useTheme();
  // Teens and profiles without height and weight aren't coached on calories,
  // so the number isn't made the headline for them.
  const headline = useStore((s) => hasNutritionTargets(s.profile));
  const kcal = useTween(draft.kcal);
  const servings = draft.servings ?? 1;
  const step = (dir: 1 | -1) => canServe(servings, dir) && onChange(withServings(draft, servings + dir * SERVING_STEP));
  return (
    <View style={{ gap: SPACE.md }}>
      <Txt variant="title" accessibilityRole="header">{draft.name}</Txt>
      <Row gap={SPACE.md} wrap justify="space-between">
        {headline ? (
          <View accessible accessibilityLabel={`${formatNumber(draft.kcal)} kilocalories`} style={styles.kcal}>
            <Txt variant="numeral" num>{formatNumber(Math.round(kcal))}</Txt>
            <Txt variant="lead" tone="muted">kcal</Txt>
          </View>
        ) : (
          <Stat value={formatNumber(draft.kcal)} unit="kcal" label="Energy" size="metricSm" />
        )}
        <View style={{ alignItems: "center", gap: 4 }}>
          <View style={[styles.stepper, { backgroundColor: c.raised }]}>
            <IconButton icon="remove" label="Smaller portion" size={40} onPress={busy ? undefined : () => step(-1)} />
            <Txt variant="bodyStrong" num center style={{ minWidth: 40 }} accessibilityLabel={`${servings} portions`} accessibilityLiveRegion="polite">
              {servings}
            </Txt>
            <IconButton icon="add" label="Bigger portion" size={40} onPress={busy ? undefined : () => step(1)} />
          </View>
          <Txt variant="footnote" tone="muted">{servings === 1 ? "portion" : "portions"}</Txt>
        </View>
      </Row>
      <View style={styles.macros}>
        {(["protein", "carbs", "fat"] as const).map((k) => (
          <View key={k} style={[styles.macro, { backgroundColor: c.raised }]}>
            <Stat value={formatNumber(draft[k])} unit="g" label={k.charAt(0).toUpperCase() + k.slice(1)} color={DATA[k]} size="metricSm" />
          </View>
        ))}
      </View>
    </View>
  );
}

function Items({ items }: { items: FoodItem[] }) {
  if (!items.length) return null;
  return (
    <View>
      <Txt variant="captionStrong" tone="muted">What’s in it</Txt>
      <Divided>
        {items.map((it, i) => (
          <Row key={`${it.name}-${i}`} gap={12} style={{ paddingVertical: 10 }}>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{it.name}</Txt>
              <Txt variant="footnote" tone="muted" num>
                {it.qty ? `${it.qty} · ` : ""}
                {it.protein} g protein
              </Txt>
            </View>
            <Txt variant="captionStrong" num>{formatNumber(it.kcal)} kcal</Txt>
          </Row>
        ))}
      </Divided>
    </View>
  );
}

/** "It was paneer, not chicken": the AI redoes the estimate with that changed. */
function FixInWords({ draft, busy, onBusy, onChange }: { draft: Draft; busy: boolean; onBusy: (b: boolean) => void; onChange: (d: Draft) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [before, setBefore] = useState<Draft | null>(null);
  // Closed while waiting: the answer has nowhere to go.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const fix = async () => {
    const correction = text.trim();
    if (!correction || busy) return;
    onBusy(true);
    setError("");
    try {
      const fixed = await fixFood(draft, correction);
      if (!open.current) return;
      setBefore(draft);
      setText("");
      onChange({ ...withItems(draft, fixed.items), name: fixed.name });
    } catch (e) {
      if (open.current) setError(e instanceof Error ? e.message : "Couldn’t apply that. Try again.");
    } finally {
      if (open.current) onBusy(false);
    }
  };

  return (
    <View style={{ gap: SPACE.sm }}>
      <Field
        label="Something not right?"
        value={text}
        onChangeText={(t) => {
          setText(t);
          setError("");
        }}
        placeholder="It was paneer, not chicken"
        maxLength={200}
        editable={!busy}
        error={error}
        returnKeyType="send"
        onSubmitEditing={fix}
      />
      {text.trim() ? (
        <Button label="Fix it" icon="sparkles" size="sm" loading={busy} onPress={fix} />
      ) : before ? (
        <Notice
          action={
            <Button
              label="Undo"
              accessibilityLabel="Undo the fix"
              variant="plain"
              size="sm"
              onPress={() => {
                onChange({ ...before, meal: draft.meal });
                setBefore(null);
              }}
            />
          }
        >
          Estimate updated
        </Notice>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: "100%", aspectRatio: 4 / 3, maxHeight: 300, borderRadius: RADIUS.xl },
  kcal: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 4, padding: 4, borderRadius: RADIUS.pill },
  macros: { flexDirection: "row", gap: 8 },
  macro: { flex: 1, padding: 12, borderRadius: 16 },
});
