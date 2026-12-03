// The "log a meal" card: describe it, search a food, snap a photo, or scan a barcode or QR code.
import { Ionicons } from "@/components/ui/Icon";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { lazy, Suspense, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { Button, Card, Field, Segmented, Stat, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { BarcodeProduct, ParsedFood, parseFood } from "@/lib/api";
import { formatNumber, timeNow } from "@/lib/date";
import { PreparedPhoto, preparePhoto } from "@/lib/photo";
import { FoodEntry, MEAL_TYPES, MealType, useStore } from "@/lib/store";

// Loaded only when first used, so opening Eat stays quick.
const BarcodeSheet = lazy(() =>
  import("./BarcodeSheet").then((m) => ({ default: m.BarcodeSheet })),
);
const FoodSearch = lazy(() =>
  import("./FoodSearch").then((m) => ({ default: m.FoodSearch })),
);
const PhotoCamera = lazy(() =>
  import("./PhotoCamera").then((m) => ({ default: m.PhotoCamera })),
);

const Loading = () => (
  <View
    style={{ minHeight: 120, alignItems: "center", justifyContent: "center" }}
  >
    <ActivityIndicator />
  </View>
);

const liveCameraSupported = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({
  value: m,
  label: m.charAt(0).toUpperCase() + m.slice(1),
}));
const EXAMPLES = [
  "2 eggs, toast and a coffee with milk",
  "Chicken biryani, 1 plate, and raita",
  "Masala dosa with sambar",
  "Greek yogurt with banana",
];

type Mode = "describe" | "search" | "photo" | "barcode";

export function mealForNow(): MealType {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 22) return "dinner";
  return "snack";
}

export function MealComposer({
  date,
  isToday,
  onManual,
}: {
  date: string;
  isToday: boolean;
  onManual: () => void;
}) {
  const { c } = useTheme();
  const addMeal = useStore((s) => s.addMeal);

  const [mode, setMode] = useState<Mode>("describe");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<
    | (ParsedFood & {
        meal: MealType;
        source: "ai" | "photo";
        photoUri?: string;
      })
    | null
  >(null);
  const [barcode, setBarcode] = useState(false);
  const [picked, setPicked] = useState<BarcodeProduct | null>(null);
  const [added, setAdded] = useState("");
  const [camera, setCamera] = useState(false);

  const reset = () => {
    setDraft(null);
    setText("");
    setNote("");
    setPhoto(null);
    setCamera(false);
    setError("");
  };

  // In the browser, open the camera inside the page (laptop webcams and phones alike).
  const webCamera = Platform.OS === "web" && liveCameraSupported();

  const pick = async (camera: boolean) => {
    setError("");
    const perm = camera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted)
      return setError("Allow photo access to log a meal from a picture.");
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      quality: 1,
      allowsEditing: false,
    };
    const res = camera
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync(opts);
    const a = res.assets?.[0];
    if (res.canceled || !a) return;
    try {
      setBusy(true);
      setPhoto(await preparePhoto(a.uri, a.width, a.height));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that photo.");
    } finally {
      setBusy(false);
    }
  };

  const analyse = async () => {
    const q = (mode === "photo" ? note : text).trim();
    if (mode === "describe" && !q)
      return setError("Describe what you ate first.");
    if (mode === "photo" && !photo) return setError("Choose a photo first.");
    setBusy(true);
    setError("");
    try {
      const parsed = await parseFood(
        q,
        mode === "photo" && photo
          ? { data: photo.data, mime: photo.mime }
          : undefined,
      );
      setDraft({
        ...parsed,
        meal: isToday ? parsed.meal : mealForNow(),
        source: mode === "photo" ? "photo" : "ai",
        photoUri: mode === "photo" ? photo?.uri : undefined,
      });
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
      source: draft.source,
    });
    setAdded(`${draft.name} added to ${draft.meal}.`);
    reset();
  };

  const addFromBarcode = (e: Omit<FoodEntry, "id" | "date" | "time">) => {
    addMeal({ ...e, date, time: timeNow() });
    setAdded(`${e.name} added to ${e.meal}.`);
  };

  return (
    <Card>
      <View style={{ gap: SPACE.md }}>
        <View style={{ gap: 4 }}>
          <Txt variant="tagline">Log a meal</Txt>
          <Txt variant="caption" tone="muted">
            Describe it, search a food, snap a photo or scan a packet. You check
            the numbers before anything is saved.
          </Txt>
        </View>

        {!draft && (
          <Segmented
            fill
            value={mode}
            onChange={(v) => {
              setMode(v);
              setCamera(false);
              setError("");
              setAdded("");
            }}
            options={[
              { value: "describe", label: "Describe" },
              { value: "search", label: "Search" },
              { value: "photo", label: "Photo" },
              { value: "barcode", label: "Scan" },
            ]}
          />
        )}

        {added && !draft ? (
          <View style={[styles.added, { backgroundColor: c.canvas }]}>
            <Ionicons name="checkmark-circle" size={18} color={c.success} />
            <Txt variant="caption" style={{ flex: 1 }}>
              {added}
            </Txt>
          </View>
        ) : null}

        {draft ? (
          <View style={{ gap: SPACE.md }}>
            <View style={[styles.draft, { backgroundColor: c.canvas }]}>
              <View
                style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
              >
                {draft.photoUri ? (
                  <Image
                    source={{ uri: draft.photoUri }}
                    style={styles.draftPhoto}
                    contentFit="cover"
                  />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{draft.name}</Txt>
                  <Txt variant="footnote" tone="muted">
                    {draft.source === "photo"
                      ? "Estimated from your photo"
                      : "Estimated from your description"}
                  </Txt>
                </View>
              </View>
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
                      <Txt variant="footnote" tone="muted" num>
                        {it.protein} g P, {it.carbs} g C, {it.fat} g F
                      </Txt>
                      <Txt
                        variant="captionStrong"
                        num
                        style={{ minWidth: 64, textAlign: "right" }}
                      >
                        {formatNumber(it.kcal)} kcal
                      </Txt>
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.draftStats}>
                <Stat
                  value={formatNumber(draft.kcal)}
                  unit="kcal"
                  label="Calories"
                  color={DATA.calories}
                  size="metricSm"
                />
                <Stat
                  value={String(draft.protein)}
                  unit="g"
                  label="Protein"
                  color={DATA.protein}
                  size="metricSm"
                />
                <Stat
                  value={String(draft.carbs)}
                  unit="g"
                  label="Carbs"
                  color={DATA.carbs}
                  size="metricSm"
                />
                <Stat
                  value={String(draft.fat)}
                  unit="g"
                  label="Fat"
                  color={DATA.fat}
                  size="metricSm"
                />
              </View>
              <Txt variant="footnote" tone="subtle">
                AI estimate. Portions vary; you can adjust each item after
                saving.
              </Txt>
            </View>
            <Segmented
              value={draft.meal}
              onChange={(v) => setDraft({ ...draft, meal: v })}
              options={MEAL_OPTIONS}
            />
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
              <Button label={`Add to ${draft.meal}`} onPress={save} />
              <Button label="Start over" variant="pearl" onPress={reset} />
            </View>
          </View>
        ) : mode === "describe" ? (
          <View style={{ gap: SPACE.md }}>
            <Field
              value={text}
              onChangeText={(t) => {
                setText(t);
                setError("");
                setAdded("");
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
                  <Button
                    key={e}
                    label={e}
                    variant="pearl"
                    size="sm"
                    onPress={() => setText(e)}
                  />
                ))}
              </View>
            )}
            <View
              style={{
                flexDirection: "row",
                gap: 10,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <Button
                label="Estimate calories"
                icon="sparkles"
                onPress={analyse}
                loading={busy}
                disabled={!text.trim()}
              />
              <Button
                label="Enter manually"
                variant="plain"
                onPress={onManual}
              />
            </View>
          </View>
        ) : mode === "search" ? (
          <Suspense fallback={<Loading />}>
            <FoodSearch
              onPick={(p) => {
                setAdded("");
                setPicked(p);
              }}
            />
          </Suspense>
        ) : mode === "photo" ? (
          <View style={{ gap: SPACE.md }}>
            {photo ? (
              <View style={{ gap: SPACE.sm }}>
                <View style={styles.photoWrap}>
                  <Image
                    source={{ uri: photo.uri }}
                    style={styles.photo}
                    contentFit="cover"
                  />
                  <Pressable
                    onPress={() => setPhoto(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Remove photo"
                    style={[
                      styles.photoClose,
                      { backgroundColor: "rgba(0,0,0,0.55)" },
                    ]}
                  >
                    <Ionicons name="close" size={18} color="#fff" />
                  </Pressable>
                </View>
                <Field
                  value={note}
                  onChangeText={setNote}
                  placeholder="Add a note (optional), e.g. “I ate half” or “cooked in ghee”"
                  error={error}
                />
              </View>
            ) : camera ? (
              <Suspense fallback={<Loading />}>
                <PhotoCamera
                  onShot={(p) => {
                    setCamera(false);
                    setError("");
                    setPhoto(p);
                  }}
                  onCancel={() => setCamera(false)}
                />
              </Suspense>
            ) : (
              <Pressable
                onPress={() => (webCamera ? setCamera(true) : pick(false))}
                accessibilityRole="button"
                accessibilityLabel={
                  webCamera
                    ? "Take a photo of your meal"
                    : "Choose a photo of your meal"
                }
                style={({ pressed }) => [
                  styles.drop,
                  { borderColor: c.hairline, backgroundColor: c.canvas },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={[styles.dropIcon, { backgroundColor: c.surface }]}>
                  <Ionicons name="camera-outline" size={26} color={c.primary} />
                </View>
                <Txt variant="bodyStrong">Snap your plate</Txt>
                <Txt
                  variant="caption"
                  tone="muted"
                  center
                  style={{ maxWidth: 320 }}
                >
                  Each dish is recognised and its portion estimated. Photos are
                  shrunk on your device first, so each one costs about as much
                  as a short message.
                </Txt>
                {error ? (
                  <Txt variant="caption" tone="danger">
                    {error}
                  </Txt>
                ) : null}
              </Pressable>
            )}
            <View
              style={{
                flexDirection: "row",
                gap: 10,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              {photo ? (
                <Button
                  label="Estimate from photo"
                  icon="sparkles"
                  onPress={analyse}
                  loading={busy}
                />
              ) : (
                !camera && (
                  <>
                    <Button
                      label="Take photo"
                      icon="camera-outline"
                      onPress={() => (webCamera ? setCamera(true) : pick(true))}
                    />
                    <Button
                      label="Choose photo"
                      icon="image-outline"
                      variant="secondary"
                      onPress={() => pick(false)}
                      loading={busy}
                    />
                  </>
                )
              )}
            </View>
          </View>
        ) : (
          <View style={{ gap: SPACE.md }}>
            <Pressable
              onPress={() => setBarcode(true)}
              accessibilityRole="button"
              accessibilityLabel="Scan a barcode or QR code"
              style={({ pressed }) => [
                styles.drop,
                { borderColor: c.hairline, backgroundColor: c.canvas },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.dropIcon, { backgroundColor: c.surface }]}>
                <Ionicons name="barcode-outline" size={26} color={c.primary} />
              </View>
              <Txt variant="bodyStrong">Scan a packet</Txt>
              <Txt
                variant="caption"
                tone="muted"
                center
                style={{ maxWidth: 320 }}
              >
                Barcode or QR code, picked up automatically. Exact label values
                from Open Food Facts, a free database of over three million
                products. No AI needed.
              </Txt>
            </Pressable>
            <Button
              label="Scan or type a code"
              icon="barcode-outline"
              onPress={() => setBarcode(true)}
            />
          </View>
        )}
      </View>

      <Suspense fallback={null}>
        {barcode && (
          <BarcodeSheet
            visible
            onClose={() => setBarcode(false)}
            defaultMeal={mealForNow()}
            onAdd={addFromBarcode}
          />
        )}
        {!!picked && (
          <BarcodeSheet
            visible
            initial={picked}
            onClose={() => setPicked(null)}
            defaultMeal={mealForNow()}
            onAdd={addFromBarcode}
          />
        )}
      </Suspense>
    </Card>
  );
}

const styles = StyleSheet.create({
  draft: { borderRadius: 14, padding: SPACE.md, gap: 8 },
  draftPhoto: { width: 56, height: 56, borderRadius: RADIUS.md },
  draftStats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACE.lg,
    marginTop: 4,
  },
  draftItem: { flexDirection: "row", alignItems: "center", gap: 12 },
  examples: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  added: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.md,
  },
  drop: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    alignItems: "center",
    gap: 8,
  },
  dropIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  photoWrap: {
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    aspectRatio: 4 / 3,
    maxHeight: 320,
  },
  photo: { width: "100%", height: "100%" },
  photoClose: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
