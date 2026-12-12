// The "log a meal" card: describe it, search a food, snap a photo, or scan a
// barcode or QR code. Each way in lives in components/food/composer; this card
// holds the shared state and turns an AI estimate into a saved meal.
import { lazy, Suspense, useState } from "react";
import { View } from "react-native";

import { Button, Card, Notice, Row, Segmented, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { BarcodeProduct, parseFood } from "@/lib/api";
import { relativeDay, timeNow } from "@/lib/date";
import { PreparedPhoto } from "@/lib/photo";
import { FoodEntry, FoodItem, useStore } from "@/lib/store";
import { DescribeMeal } from "./composer/DescribeMeal";
import { Draft, DraftReview } from "./composer/DraftReview";
import { Loading } from "./composer/Loading";
import { PhotoMeal } from "./composer/PhotoMeal";
import { ScanEntry } from "./composer/ScanEntry";
import { mealForNow } from "./meal-time";

// Loaded only when first used, so opening Eat stays quick.
const BarcodeSheet = lazy(() => import("./BarcodeSheet").then((m) => ({ default: m.BarcodeSheet })));
const FoodSearch = lazy(() => import("./FoodSearch").then((m) => ({ default: m.FoodSearch })));

type Mode = "describe" | "search" | "photo" | "barcode";

export function MealComposer({ date, isToday, onManual }: { date: string; isToday: boolean; onManual: () => void }) {
  const addMeal = useStore((s) => s.addMeal);

  const [mode, setMode] = useState<Mode>("search");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftDate, setDraftDate] = useState(date);
  const [barcode, setBarcode] = useState(false);
  const [picked, setPicked] = useState<BarcodeProduct | null>(null);
  const [added, setAdded] = useState("");

  const reset = () => {
    setDraft(null);
    setText("");
    setNote("");
    setPhoto(null);
    setError("");
  };

  const analyse = async () => {
    const fromPhoto = mode === "photo";
    const q = (fromPhoto ? note : text).trim();
    if (!fromPhoto && !q) return setError("Describe what you ate first.");
    if (fromPhoto && !photo) return setError("Choose a photo first.");
    setBusy(true);
    setError("");
    try {
      const parsed = await parseFood(q, fromPhoto && photo ? { data: photo.data, mime: photo.mime } : undefined);
      setDraftDate(date);
      setDraft({
        ...parsed,
        meal: isToday ? parsed.meal : mealForNow(),
        source: fromPhoto ? "photo" : "ai",
        photoUri: fromPhoto ? photo?.uri : undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't work that out.");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!draft) return;
    const { meal, name, items, kcal, protein, carbs, fat, fiber, source } = draft;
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

  const body = draft ? (
    <DraftReview draft={draft} onChange={setDraft} onSave={save} onReset={reset} />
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
      onEstimate={analyse}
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
  ) : mode === "photo" ? (
    <PhotoMeal photo={photo} onPhoto={setPhoto} note={note} onNote={setNote} error={error} onError={setError} busy={busy} onEstimate={analyse} />
  ) : (
    <ScanEntry onScan={() => setBarcode(true)} />
  );

  return (
    <Card>
      <View style={{ gap: SPACE.md }}>
        <Row gap={SPACE.xs} wrap>
          <View style={{ flex: 1 }}>
            <Txt variant="tagline">{draft ? "Review meal" : "Log a meal"}</Txt>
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
            }}
            options={[
              { value: "search", label: "Search" },
              { value: "describe", label: "Describe" },
              { value: "photo", label: "Photo" },
              { value: "barcode", label: "Scan" },
            ]}
          />
        )}

        {added && !draft ? <Notice>{added}</Notice> : null}

        {body}
      </View>

      <Suspense fallback={null}>
        {barcode && <BarcodeSheet visible onClose={() => setBarcode(false)} defaultMeal={mealForNow()} onAdd={addFromBarcode} />}
        {!!picked && <BarcodeSheet visible initial={picked} onClose={() => setPicked(null)} defaultMeal={mealForNow()} onAdd={addFromBarcode} />}
      </Suspense>
    </Card>
  );
}
