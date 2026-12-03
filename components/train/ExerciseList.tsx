import { Ionicons } from "@/components/ui/Icon";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Button, EmptyState, Field, Segmented, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Exercise, getExercisesByMuscle, searchExercises } from "@/lib/api";

export const MUSCLES = [
  { value: "chest", label: "Chest" },
  { value: "lats", label: "Back" },
  { value: "shoulders", label: "Shoulders" },
  { value: "biceps", label: "Biceps" },
  { value: "triceps", label: "Triceps" },
  { value: "quads", label: "Quads" },
  { value: "hamstrings", label: "Hamstrings" },
  { value: "glutes", label: "Glutes" },
  { value: "abs", label: "Core" },
  { value: "calves", label: "Calves" },
  { value: "cardio", label: "Cardio" },
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Search + browse the exercise library. `onPick` adds to a workout; without it, rows expand to show how-to steps. */
export function ExerciseList({ onPick, compact }: { onPick?: (name: string) => void; compact?: boolean }) {
  const { c } = useTheme();
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("chest");
  const [results, setResults] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const id = ++reqId.current;
    const q = query.trim();
    const t = setTimeout(
      async () => {
        setLoading(true);
        setError("");
        try {
          const data = q ? await searchExercises(q) : await getExercisesByMuscle(muscle);
          if (id === reqId.current) setResults(data);
        } catch (e) {
          if (id === reqId.current) setError(e instanceof Error ? e.message : "Couldn't load exercises.");
        } finally {
          if (id === reqId.current) setLoading(false);
        }
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [query, muscle]);

  return (
    <View style={{ gap: SPACE.md }}>
      <Field pill icon="search" value={query} onChangeText={setQuery} placeholder="Search 870+ exercises" autoCorrect={false} returnKeyType="search" />
      {!query.trim() && <Segmented value={muscle} onChange={setMuscle} options={MUSCLES} />}

      {loading && results.length === 0 ? (
        <ActivityIndicator color={c.inkSubtle} style={{ paddingVertical: SPACE.xl }} />
      ) : error ? (
        <EmptyState icon="cloud-offline-outline" title="Exercise library unavailable" body={`${error} Make sure the API is running.`} />
      ) : results.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title={`No match for “${query.trim()}”`}
          body="Try a shorter name like “row” or “press”."
          action={onPick && query.trim() ? <Button label={`Add “${query.trim()}” anyway`} variant="secondary" size="sm" onPress={() => onPick(cap(query.trim()))} /> : undefined}
        />
      ) : (
        <View style={[styles.list, { borderColor: c.hairline, backgroundColor: c.surface }]}>
          {results.map((ex, i) => {
            const expanded = open === ex.id;
            return (
              <View key={ex.id} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline }}>
                <Pressable
                  onPress={() => (onPick ? onPick(ex.name) : setOpen(expanded ? null : ex.id))}
                  accessibilityRole="button"
                  accessibilityLabel={onPick ? `Add ${ex.name}` : `${ex.name}, show how to`}
                  style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
                >
                  {ex.gifUrl ? (
                    <Image source={{ uri: ex.gifUrl }} style={[styles.thumb, { backgroundColor: c.track }]} contentFit="cover" transition={150} />
                  ) : (
                    <View style={[styles.thumb, { backgroundColor: c.track }]} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyStrong" numberOfLines={1}>
                      {ex.name}
                    </Txt>
                    <Txt variant="caption" tone="muted" numberOfLines={1}>
                      {cap(ex.target)}, {ex.equipment}
                    </Txt>
                  </View>
                  <Ionicons
                    name={onPick ? "add-circle" : expanded ? "chevron-up" : "chevron-down"}
                    size={onPick ? 26 : 18}
                    color={onPick ? c.primary : c.inkSubtle}
                  />
                </Pressable>
                {expanded && !compact && (
                  <View style={styles.detail}>
                    {ex.images && ex.images.length > 1 ? (
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        {ex.images.slice(0, 2).map((src) => (
                          <Image key={src} source={{ uri: src }} style={[styles.photo, { backgroundColor: c.track }]} contentFit="cover" />
                        ))}
                      </View>
                    ) : null}
                    {ex.instructions.map((step, n) => (
                      <View key={n} style={{ flexDirection: "row", gap: 10 }}>
                        <Txt variant="captionStrong" tone="subtle" num style={{ width: 18 }}>
                          {n + 1}
                        </Txt>
                        <Txt variant="caption" style={{ flex: 1 }}>
                          {step}
                        </Txt>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: RADIUS.lg, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 60 },
  thumb: { width: 44, height: 44, borderRadius: RADIUS.sm },
  detail: { paddingHorizontal: 14, paddingBottom: 16, gap: 10 },
  photo: { flex: 1, aspectRatio: 4 / 3, borderRadius: RADIUS.sm },
});
