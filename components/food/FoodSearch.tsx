// Search foods by name: built-in common foods first (instant, offline), then
// USDA and Open Food Facts through the backend. No AI tokens at all. Before
// anything is typed, the foods logged most recently are one tap away.
import { Ionicons } from "@/components/ui/Icon";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Field, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { BarcodeProduct, FoodResult, searchFoods } from "@/lib/api";
import { formatNumber } from "@/lib/date";
import { LocalFood, searchLocalFoods } from "@/lib/foods";
import { FoodItem, useStore } from "@/lib/store";

/** The last few different foods logged, newest first, with the portion used. */
function recentItems(meals: { date: string; time: string; items: FoodItem[] }[], limit = 8): FoodItem[] {
  const seen = new Set<string>();
  const out: FoodItem[] = [];
  const sorted = [...meals].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  for (const m of sorted) {
    for (const it of m.items) {
      const k = it.name.trim().toLowerCase();
      if (!k || seen.has(k) || !(it.kcal > 0)) continue;
      seen.add(k);
      out.push(it);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

function RecentRow({ item, onPress }: { item: FoodItem; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Log ${item.name}, ${item.qty}, ${Math.round(item.kcal)} kcal again`}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.row, { borderColor: c.hairline }, (pressed || hovered) && { backgroundColor: c.chip }]}
    >
      <View style={[styles.thumb, { backgroundColor: c.raised, alignItems: "center", justifyContent: "center" }]}>
        <Ionicons name="time-outline" size={18} color={c.inkMuted} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="caption" numberOfLines={2}>
          {item.name}
        </Txt>
        <Txt variant="footnote" tone="muted" numberOfLines={1}>
          {[item.qty, `${Math.round(item.protein)} g protein`].filter(Boolean).join(", ")}
        </Txt>
      </View>
      <Txt variant="captionStrong" num>
        {formatNumber(Math.round(item.kcal))} kcal
      </Txt>
      <Ionicons name="add-circle" size={22} color={c.primary} />
    </Pressable>
  );
}

export const localToProduct = (f: LocalFood): BarcodeProduct => ({
  code: "",
  name: f.name,
  brand: "",
  quantity: "",
  servingSize: f.serving[0],
  servingGrams: f.serving[1],
  image: null,
  per100: f.per100,
  source: "local",
});

function Row({ p, onPress }: { p: BarcodeProduct; onPress: () => void }) {
  const { c } = useTheme();
  const g = p.servingGrams ?? 100;
  const kcal = Math.round((p.per100.kcal * g) / 100);
  const sub =
    p.source === "local"
      ? `${p.servingSize} (${g} g)`
      : p.source === "usda"
        ? "USDA, per 100 g"
        : [p.brand, p.servingGrams ? `serving ${Math.round(g)} g` : "per 100 g"].filter(Boolean).join(", ");
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${kcal} kcal. Choose a portion`}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.row,
        { borderColor: c.hairline },
        (pressed || hovered) && { backgroundColor: c.chip },
      ]}
    >
      {p.image ? (
        <Image source={{ uri: p.image }} style={[styles.thumb, { backgroundColor: c.raised }]} contentFit="contain" />
      ) : (
        <View style={[styles.thumb, { backgroundColor: c.raised, alignItems: "center", justifyContent: "center" }]}>
          <Ionicons name={p.source === "usda" ? "leaf-outline" : "restaurant-outline"} size={18} color={c.inkMuted} />
        </View>
      )}
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="caption" numberOfLines={2}>
          {p.name}
        </Txt>
        <Txt variant="footnote" tone="muted" numberOfLines={1}>
          {sub}
        </Txt>
      </View>
      <Txt variant="captionStrong" num>
        {formatNumber(kcal)} kcal
      </Txt>
      <Ionicons name="add-circle" size={22} color={c.primary} />
    </Pressable>
  );
}

export function FoodSearch({ onPick, onRecent }: { onPick: (p: BarcodeProduct) => void; onRecent?: (item: FoodItem) => void }) {
  const [q, setQ] = useState("");
  const meals = useStore((s) => s.meals);
  const recent = useMemo(() => (onRecent ? recentItems(meals) : []), [meals, onRecent]);
  const [online, setOnline] = useState<FoodResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const local = useMemo(() => searchLocalFoods(q), [q]);

  useEffect(() => {
    const term = q.trim();
    setOnline([]);
    setNote("");
    if (term.length < 3) return;
    let live = true;
    // Wait for a pause in typing so each search is one request.
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await searchFoods(term);
        if (!live) return;
        setOnline(r.results);
        if (r.partial) setNote("One of the food databases didn't answer, so some results may be missing.");
      } catch (e) {
        if (live) setNote(e instanceof Error ? e.message : "Couldn't search right now.");
      } finally {
        if (live) setBusy(false);
      }
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const term = q.trim();
  return (
    <View style={{ gap: SPACE.md }}>
      <Field value={q} onChangeText={setQ} icon="search" pill placeholder="Search foods, e.g. idli, paneer, oats" autoCorrect={false} returnKeyType="search" />
      {!term ? (
        <View style={{ gap: SPACE.sm }}>
          {recent.length > 0 && onRecent && (
            <View>
              <Txt variant="captionStrong" tone="muted" style={styles.head}>
                Recent foods
              </Txt>
              {recent.map((it) => (
                <RecentRow key={it.name} item={it} onPress={() => onRecent(it)} />
              ))}
            </View>
          )}
          <Txt variant="caption" tone="muted">
            Exact numbers without AI: about 100 everyday Indian and international foods built in, plus USDA&apos;s food database and Open Food Facts for branded products.
          </Txt>
        </View>
      ) : (
        <View style={{ gap: SPACE.sm }}>
          {local.length > 0 && (
            <View>
              <Txt variant="captionStrong" tone="muted" style={styles.head}>
                Common foods
              </Txt>
              {local.map((f) => (
                <Row key={f.name} p={localToProduct(f)} onPress={() => onPick(localToProduct(f))} />
              ))}
            </View>
          )}
          {term.length >= 3 && (
            <View>
              <View style={[styles.head, { flexDirection: "row", alignItems: "center", gap: 8 }]}>
                <Txt variant="captionStrong" tone="muted">
                  Food databases
                </Txt>
                {busy && <ActivityIndicator size="small" />}
              </View>
              {online.map((p) => (
                <Row key={p.id} p={p} onPress={() => onPick(p)} />
              ))}
              {!busy && online.length === 0 && !note && (
                <Txt variant="caption" tone="muted">
                  No matches. Try a simpler name, or describe the meal for an AI estimate.
                </Txt>
              )}
              {note ? (
                <Txt variant="footnote" tone="subtle">
                  {note}
                </Txt>
              ) : null}
            </View>
          )}
          {term.length < 3 && local.length === 0 && (
            <Txt variant="caption" tone="muted">
              Keep typing to search the food databases.
            </Txt>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth, borderRadius: RADIUS.sm },
  thumb: { width: 36, height: 36, borderRadius: 8 },
});
