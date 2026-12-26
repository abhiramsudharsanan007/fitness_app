import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { byRegion, count, guideFor, searchByName } from "@/backend/lib/exercises";
import { Ionicons } from "@/components/ui/Icon";
import { Button, EmptyState, Field, Row, Segmented, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { Exercise } from "@/lib/api";
import { CatalogMascot } from "./CatalogMascot";
import { MascotFace, mascotFor } from "./ExerciseMascot";
import { MascotPlayer } from "./MascotPlayer";
import { ExerciseDetails } from "./MovementDemo";
import { MuscleMap } from "./MuscleMap";

const DEFAULT_REGION = ["chest", "lats", "quadriceps", "abdominals"];
const PAGE_SIZE = 8;
const EQUIPMENT_FILTERS = [
  { label: "All", value: "all" },
  { label: "Bodyweight", value: "body only" },
  { label: "Dumbbell", value: "dumbbell" },
  { label: "Barbell", value: "barbell" },
  { label: "Cable", value: "cable" },
] as const;

export function ExerciseReference({ name, children, mascot = false, pace, hold }: {
  name: string; children?: React.ReactNode; mascot?: boolean; pace?: number | null; hold?: boolean;
}) {
  const guide = guideFor(name);
  if (guide) return (
    <View style={{ gap: SPACE.sm }}>
      {mascot && <CatalogMascot id={guide.id} name={guide.name} equipment={guide.equipment} pace={pace} hold={hold || guide.category === "stretching"} />}
      <ExerciseDetails exercise={guide}>{children}</ExerciseDetails>
    </View>
  );
  return <>{children}<Txt tone="muted">There are no form instructions for this exercise in the library.</Txt></>;
}

export default function ExerciseBrowser({ onPick, pickLabel = "Add to workout", initialExercise = "" }: {
  onPick?: (name: string) => void; pickLabel?: string; initialExercise?: string;
}) {
  const { c } = useTheme();
  const [query, setQuery] = useState(initialExercise);
  const [region, setRegion] = useState<{ label: string; muscles: string[] } | null>(null);
  const [preview, setPreview] = useState<Exercise | null>(() => initialExercise ? guideFor(initialExercise) ?? null : null);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [equipment, setEquipment] = useState<(typeof EQUIPMENT_FILTERS)[number]["value"]>("all");
  const q = query.trim();
  const results = useMemo(() => {
    if (q) {
      const matches = searchByName(q, count);
      const exact = guideFor(q);
      return exact ? [exact, ...matches.filter((exercise) => exercise.id !== exact.id)] : matches;
    }
    return byRegion(region?.muscles ?? DEFAULT_REGION, count).sort(
      (a, b) => Number(Boolean(mascotFor(b.name))) - Number(Boolean(mascotFor(a.name))),
    );
  }, [q, region]);
  const filtered = equipment === "all" ? results : results.filter((exercise) => exercise.equipment.toLowerCase() === equipment);
  const clearSearch = () => { setQuery(""); setPreview(null); setShown(PAGE_SIZE); };

  return (
    <View style={{ gap: SPACE.md }}>
      <Field
        pill
        icon="search"
        value={query}
        onChangeText={(text) => { setPreview(null); setQuery(text); setShown(PAGE_SIZE); }}
        placeholder={`Search ${count} exercises`}
        accessibilityLabel="Search exercises"
        autoCorrect={false}
        returnKeyType="search"
      />
      {!q && <MuscleMap selected={region?.label ?? null} onSelect={(next) => { clearSearch(); setRegion(next); }} />}
      <Row gap={SPACE.xs} wrap>
        <Txt variant="captionStrong" style={{ flex: 1 }}>Equipment</Txt>
        {q ? <Button label="Clear search" size="sm" variant="plain" onPress={clearSearch} /> :
          <Button label="Browse cardio" size="sm" variant="plain" onPress={() => { setRegion({ label: "Cardio", muscles: ["cardio"] }); setEquipment("all"); clearSearch(); }} />}
      </Row>
      <Segmented value={equipment} options={[...EQUIPMENT_FILTERS]} onChange={(value) => { setEquipment(value); setShown(PAGE_SIZE); setPreview(null); }} />
      <Row gap={SPACE.xs}>
        <Txt variant="bodyStrong" accessibilityRole="header" style={{ flex: 1 }}>{q ? "Search results" : region ? `${region.label} exercises` : "Browse exercises"}</Txt>
        <Txt variant="caption" tone="muted">{filtered.length} {filtered.length === 1 ? "exercise" : "exercises"}</Txt>
      </Row>
      {filtered.length === 0 ? (
        <EmptyState icon="search-outline" title={q ? `No match for “${q}”` : "No exercises match"} body={equipment === "all" ? "Try a shorter name like “row” or “press”." : "Try a different equipment filter."}
          action={equipment !== "all" ? <Button label="Show all equipment" variant="secondary" onPress={() => setEquipment("all")} /> : undefined} />
      ) : (
        <View style={[styles.list, { borderColor: c.hairline, backgroundColor: c.surface }]}>
          {filtered.slice(0, shown).map((exercise, i) => {
            const expanded = preview?.id === exercise.id;
            const mascot = mascotFor(exercise.name);
            return (
              <View key={exercise.id} style={i > 0 ? { borderTopWidth: 1, borderColor: c.hairline } : undefined}>
                <Pressable
                  onPress={() => setPreview(expanded ? null : exercise)}
                  accessibilityRole="button"
                  accessibilityLabel={`${exercise.name}, show how to`}
                  accessibilityState={{ expanded }}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.chip }]}
                >
                  <View style={styles.thumb} aria-hidden>
                    <MascotFace />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyStrong">{exercise.name}</Txt>
                    <Txt variant="caption" tone="muted">{exercise.target} · {exercise.equipment}</Txt>
                  </View>
                  <Ionicons name={expanded ? "chevron-up" : "chevron-down"} color={c.inkSubtle} size={18} />
                </Pressable>
                {expanded && (
                  <View style={styles.detail}>
                    {mascot
                      ? <MascotPlayer key={exercise.id} movement={mascot} />
                      : <CatalogMascot key={exercise.id} id={exercise.id} name={exercise.name} equipment={exercise.equipment} hold={exercise.category === "stretching"} />}
                    {onPick && <Button label={pickLabel} onPress={() => onPick(exercise.name)} />}
                    <ExerciseDetails key={`details-${exercise.id}`} exercise={exercise} />
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
      {shown < filtered.length && <Button label="Show more exercises" variant="secondary" onPress={() => setShown(shown + PAGE_SIZE)} />}
      {onPick && q !== "" && !guideFor(q) && <Button label={`Add “${q}” as a custom exercise`} variant="secondary" onPress={() => onPick(q)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderRadius: RADIUS.lg, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 9 },
  thumb: { width: 56, height: 48, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center", backgroundColor: "#13253b" },
  detail: { padding: SPACE.sm, gap: SPACE.sm },
});
