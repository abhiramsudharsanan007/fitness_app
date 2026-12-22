// The "log a meal" card: search a food, describe the meal, or use the camera
// (photo or barcode). Each way in lives in components/food/composer and
// components/food/camera; this card holds the shared state and turns an AI
// estimate into a saved meal.
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Card, Notice, Row, Segmented, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { BarcodeProduct, parseFood } from "@/lib/api";
import { formatNumber, relativeDay, timeNow } from "@/lib/date";
import { preparePhoto, PreparedPhoto } from "@/lib/photo";
import { FoodEntry, FoodItem, useStore } from "@/lib/store";
import { dropTempPhoto } from "@/lib/temp-photo";
import type { CameraMode } from "./camera/FoodCamera";
import { DescribeMeal } from "./composer/DescribeMeal";
import { Draft, DraftSheet } from "./composer/DraftSheet";
import { Loading } from "./composer/Loading";
import { PhotoMeal } from "./composer/PhotoMeal";
import { mealForNow } from "./meal-time";

// Loaded only when first used, so opening Eat stays quick.
const BarcodeSheet = lazy(() => import("./BarcodeSheet").then((m) => ({ default: m.BarcodeSheet })));
const FoodCamera = lazy(() => import("./camera/FoodCamera").then((m) => ({ default: m.FoodCamera })));
const FoodSearch = lazy(() => import("./FoodSearch").then((m) => ({ default: m.FoodSearch })));

type Mode = "describe" | "search" | "camera";

export function MealComposer({
  date,
  isToday,
  onManual,
  snap,
  onSnapOpened,
}: {
  date: string;
  isToday: boolean;
  onManual: () => void;
  /** Open the camera straight away (Quick add's "Snap a meal"). */
  snap?: boolean;
  onSnapOpened?: () => void;
}) {
  const { c } = useTheme();
  const addMeal = useStore((s) => s.addMeal);

  const [mode, setMode] = useState<Mode>("search");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [draftDate, setDraftDate] = useState(date);
  const [camera, setCamera] = useState<CameraMode | null>(null);
  // The barcode sheet: a code the camera read, or "" to type one.
  const [code, setCode] = useState<string | null>(null);
  const [picked, setPicked] = useState<BarcodeProduct | null>(null);
  const [added, setAdded] = useState("");
  // Counts estimates, so one that was cancelled can't come back later.
  const run = useRef(0);

  const reset = () => {
    run.current++;
    setBusy(false);
    setDraft(null);
    setReviewing(false);
    setText("");
    setNote("");
    if (photo) dropTempPhoto(photo.uri);
    setPhoto(null);
    setError("");
  };

  const openCamera = (m: CameraMode) => {
    setError("");
    setAdded("");
    setCamera(m);
  };

  useEffect(() => {
    if (!snap) return;
    onSnapOpened?.();
    if (draft || photo) return; // an unfinished meal comes first
    setMode("camera");
    openCamera("photo");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  const estimate = async (words: string, shot: PreparedPhoto | null) => {
    const mine = ++run.current;
    setBusy(true);
    setError("");
    try {
      const parsed = await parseFood(words.trim(), shot ? { data: shot.data, mime: shot.mime } : undefined);
      if (mine !== run.current) return;
      setDraftDate(date);
      setDraft({ ...parsed, meal: isToday ? parsed.meal : mealForNow(), source: shot ? "photo" : "ai", photoUri: shot?.uri });
      setReviewing(true);
    } catch (e) {
      if (mine === run.current) setError(e instanceof Error ? e.message : "Couldn't work that out.");
    } finally {
      if (mine === run.current) setBusy(false);
    }
  };

  const describe = () => (text.trim() ? estimate(text, null) : setError("Describe what you ate first."));

  // A photo goes straight to the estimate; corrections happen in the review.
  const takeShot = (shot: PreparedPhoto) => {
    setCamera(null);
    setMode("camera");
    setNote("");
    setPhoto(shot);
    void estimate("", shot);
  };

  const pickPhoto = async () => {
    const failed = (message: string) => {
      setCamera(null);
      setMode("camera");
      setError(message);
    };
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return failed("Allow photo access to log a meal from a picture.");
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsEditing: false });
    const a = res.assets?.[0];
    if (res.canceled || !a) return;
    try {
      takeShot(await preparePhoto(a.uri, a.width, a.height));
    } catch (e) {
      failed(e instanceof Error ? e.message : "Couldn't read that photo.");
    }
  };

  const save = () => {
    if (!draft) return;
    const { meal, name, items, kcal, protein, carbs, fat, fiber, source } = draft;
    // The photo is only for the estimate: it isn't kept (storage space, privacy).
    addMeal({ date: draftDate, time: timeNow(), meal, name, items, kcal, protein, carbs, fat, fiber, source });
    setAdded(`${name} added to ${meal} · ${relativeDay(draftDate)}.`);
    reset();
  };

  // A recent food from Search, logged again with the same portion.
  const addRecent = (it: FoodItem) => {
    const meal = mealForNow();
    const { name, kcal, protein, carbs, fat, fiber } = it;
    addMeal({ date, time: timeNow(), meal, name, items: [it], kcal, protein, carbs, fat, fiber, source: "search" });
    setAdded(`${name} added to ${meal}.`);
  };

  const addFromBarcode = (e: Omit<FoodEntry, "id" | "date" | "time">) => {
    addMeal({ ...e, date, time: timeNow() });
    setAdded(`${e.name} added to ${e.meal}.`);
  };

  const body = draft && reviewing ? null : draft ? (
    // The review was closed without a decision: the estimate waits here.
    <View style={[styles.waiting, { backgroundColor: c.raised }]}>
      <Row gap={12}>
        {draft.photoUri ? <Image source={{ uri: draft.photoUri }} style={styles.thumb} contentFit="cover" accessibilityLabel="" /> : null}
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{draft.name}</Txt>
          <Txt variant="caption" tone="muted" num>{formatNumber(draft.kcal)} kcal, not added yet</Txt>
        </View>
      </Row>
      <Row gap={10} wrap>
        <Button label="Review and add" size="sm" onPress={() => setReviewing(true)} />
        <Button label="Discard" size="sm" variant="plain" onPress={reset} />
      </Row>
    </View>
  ) : mode === "describe" ? (
    <DescribeMeal
      text={text}
      onChangeText={(t) => {
        setText(t);
        setError("");
        setAdded("");
      }}
      error={error}
      busy={busy}
      onEstimate={describe}
    />
  ) : mode === "search" ? (
    <Suspense fallback={<Loading />}>
      <FoodSearch
        onPick={(p) => {
          setAdded("");
          setPicked(p);
        }}
        onRecent={addRecent}
      />
    </Suspense>
  ) : (
    <PhotoMeal
      photo={photo}
      note={note}
      onNote={setNote}
      error={error}
      busy={busy}
      onEstimate={() => estimate(note, photo)}
      onDiscard={reset}
      onSnap={() => openCamera("photo")}
      onLibrary={pickPhoto}
      onScan={() => openCamera("barcode")}
    />
  );

  return (
    <Card>
      <View style={{ gap: SPACE.md }}>
        <Row gap={SPACE.xs} wrap>
          <View style={{ flex: 1 }}>
            <Txt variant="tagline">Log a meal</Txt>
            <Txt variant="caption" tone="muted">{relativeDay(draft ? draftDate : date)}</Txt>
          </View>
          {!draft && <Button label="Enter manually" variant="plain" onPress={onManual} />}
        </Row>

        {!draft && (
          <Segmented
            fill
            value={mode}
            onChange={(v) => {
              if (busy) return;
              setMode(v);
              setError("");
              setAdded("");
              // One tap to the camera; closing it leaves the other choices here.
              if (v === "camera" && !photo) openCamera("photo");
            }}
            options={[
              { value: "search", label: "Search" },
              { value: "describe", label: "Describe" },
              { value: "camera", label: "Camera" },
            ]}
          />
        )}

        {added && !draft ? <Notice>{added}</Notice> : null}

        {body}
      </View>

      {draft && reviewing && <DraftSheet draft={draft} onChange={setDraft} onSave={save} onClose={() => setReviewing(false)} onDiscard={reset} />}

      <Suspense fallback={null}>
        {camera && (
          <FoodCamera
            mode={camera}
            onMode={setCamera}
            onShot={takeShot}
            onLibrary={pickPhoto}
            onCode={(read) => {
              setCamera(null);
              setCode(read);
            }}
            onType={() => {
              setCamera(null);
              setCode("");
            }}
            onSearch={() => {
              setCamera(null);
              setMode("search");
            }}
            onClose={() => setCamera(null)}
          />
        )}
        {code !== null && (
          <BarcodeSheet
            visible
            scanned={code}
            onScan={() => {
              setCode(null);
              openCamera("barcode");
            }}
            onClose={() => setCode(null)}
            defaultMeal={mealForNow()}
            onAdd={addFromBarcode}
          />
        )}
        {!!picked && <BarcodeSheet visible initial={picked} onClose={() => setPicked(null)} defaultMeal={mealForNow()} onAdd={addFromBarcode} />}
      </Suspense>
    </Card>
  );
}

const styles = StyleSheet.create({
  waiting: { gap: SPACE.md, padding: SPACE.md, borderRadius: RADIUS.lg },
  thumb: { width: 56, height: 56, borderRadius: RADIUS.md },
});
