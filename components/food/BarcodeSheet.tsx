// Scan or type a barcode → Open Food Facts → choose a portion → add.
// Also used for foods picked from search (pass `initial`), skipping the scan.
import { Ionicons } from "@/components/ui/Icon";
import { Image } from "expo-image";
import { useCallback, useEffect, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

import { Button, Field, Segmented, Sheet, Stat, Txt } from "@/components/ui";
import { DATA, RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { BarcodeProduct, lookupBarcode } from "@/lib/api";
import { ScannedCode, readScannedCode } from "@/lib/codes";
import { formatNumber } from "@/lib/date";
import { FoodEntry, MEAL_TYPES, MealType } from "@/lib/store";
import { BarcodeScanner, scannerSupported } from "./BarcodeScanner";

const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({
  value: m,
  label: m.charAt(0).toUpperCase() + m.slice(1),
}));

export function BarcodeSheet({
  visible,
  onClose,
  defaultMeal,
  onAdd,
  initial,
}: {
  visible: boolean;
  onClose: () => void;
  defaultMeal: MealType;
  onAdd: (entry: Omit<FoodEntry, "id" | "date" | "time">) => void;
  /** A food chosen from search: go straight to the portion step. */
  initial?: BarcodeProduct | null;
}) {
  const { c } = useTheme();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [product, setProduct] = useState<BarcodeProduct | null>(null);
  const [grams, setGrams] = useState("100");
  const [meal, setMeal] = useState<MealType>(defaultMeal);
  const [scanKey, setScanKey] = useState(0);
  // A QR code that isn't a product: show what it says instead of looking it up.
  const [other, setOther] = useState<Exclude<
    ScannedCode,
    { kind: "product" }
  > | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCode("");
    setError("");
    setOther(null);
    setProduct(initial ?? null);
    setGrams(
      String(initial?.servingGrams ? Math.round(initial.servingGrams) : 100),
    );
    setMeal(defaultMeal);
  }, [visible, defaultMeal, initial]);

  const find = useCallback(async (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    setCode(digits);
    if (digits.length < 8) return setError("Barcodes have 8 to 13 digits.");
    setBusy(true);
    setError("");
    try {
      const p = await lookupBarcode(digits);
      setProduct(p);
      setGrams(String(p.servingGrams ? Math.round(p.servingGrams) : 100));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't look that up.");
      setScanKey((k) => k + 1); // restart the camera for another try
    } finally {
      setBusy(false);
    }
  }, []);

  // Whatever the camera read: barcode numbers and product QR codes are looked up.
  const onScan = useCallback(
    (raw: string) => {
      const read = readScannedCode(raw);
      if (read.kind === "product") return find(read.code);
      setOther(read);
    },
    [find],
  );

  const scanAgain = () => {
    setOther(null);
    setScanKey((k) => k + 1);
  };

  if (!visible) return null;

  const g = Math.max(0, parseFloat(grams.replace(",", ".")) || 0);
  const f = g / 100;
  const n = product
    ? {
        kcal: Math.round(product.per100.kcal * f),
        protein: Math.round(product.per100.protein * f),
        carbs: Math.round(product.per100.carbs * f),
        fat: Math.round(product.per100.fat * f),
        fiber: Math.round(product.per100.fiber * f),
      }
    : null;

  const add = () => {
    if (!product || !n || g <= 0) return;
    const name =
      product.brand &&
      !product.name.toLowerCase().includes(product.brand.toLowerCase())
        ? `${product.brand} ${product.name}`
        : product.name;
    onAdd({
      meal,
      name: name.slice(0, 60),
      items: [{ name: product.name, qty: `${formatNumber(g)} g`, ...n }],
      ...n,
      source: initial ? "search" : "barcode",
    });
    onClose();
  };

  const portionOptions = [
    ...(product?.servingGrams
      ? [
          {
            value: String(Math.round(product.servingGrams)),
            label: `${product.source === "local" && product.servingSize ? product.servingSize : "1 serving"} (${Math.round(product.servingGrams)} g)`,
          },
        ]
      : []),
    { value: "50", label: "50 g" },
    { value: "100", label: "100 g" },
    { value: "200", label: "200 g" },
  ].filter((o, i, a) => a.findIndex((x) => x.value === o.value) === i);

  return (
    <Sheet
      visible
      onClose={onClose}
      title={
        initial
          ? "Add food"
          : product
            ? "Add packaged food"
            : "Scan a barcode or QR code"
      }
      footer={
        product ? (
          <View
            style={{
              flexDirection: "row",
              gap: 10,
              justifyContent: "space-between",
              flexWrap: "wrap",
            }}
          >
            {initial ? (
              <Button label="Cancel" variant="plain" onPress={onClose} />
            ) : (
              <Button
                label="Scan another"
                variant="plain"
                onPress={() => {
                  setProduct(null);
                  setScanKey((k) => k + 1);
                }}
              />
            )}
            <Button label={`Add to ${meal}`} onPress={add} disabled={g <= 0} />
          </View>
        ) : (
          <Button
            label="Look up"
            full
            size="lg"
            onPress={() => find(code)}
            loading={busy}
            disabled={code.replace(/\D/g, "").length < 8}
          />
        )
      }
    >
      {!product ? (
        <>
          {other ? (
            <View style={[styles.other, { backgroundColor: c.canvas }]}>
              <View
                style={{
                  flexDirection: "row",
                  gap: 10,
                  alignItems: "flex-start",
                }}
              >
                <Ionicons name="qr-code-outline" size={22} color={c.inkMuted} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt variant="bodyStrong">
                    {other.kind === "link"
                      ? "This QR code opens a web page"
                      : "This QR code holds text"}
                  </Txt>
                  <Txt
                    variant="caption"
                    tone="muted"
                    numberOfLines={4}
                    selectable
                  >
                    {other.kind === "link" ? other.url : other.text}
                  </Txt>
                  <Txt variant="footnote" tone="subtle">
                    It has no product number, so there are no nutrition details
                    to add. Try the barcode on the pack instead.
                  </Txt>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                <Button
                  label="Scan again"
                  icon="scan-outline"
                  size="sm"
                  onPress={scanAgain}
                />
                {other.kind === "link" && /^https?:\/\//i.test(other.url) && (
                  <Button
                    label="Open link"
                    icon="open-outline"
                    size="sm"
                    variant="secondary"
                    onPress={() => Linking.openURL(other.url)}
                  />
                )}
              </View>
            </View>
          ) : (
            scannerSupported() && (
              <BarcodeScanner key={scanKey} onCode={onScan} />
            )
          )}
          <Field
            label={scannerSupported() ? "Or type the number" : "Barcode number"}
            value={code}
            onChangeText={(t) => {
              setCode(t);
              setError("");
            }}
            keyboardType="number-pad"
            placeholder="8901234567890"
            error={error}
            onSubmitEditing={() => find(code)}
            autoFocus={!scannerSupported()}
          />
          <Txt variant="footnote" tone="subtle">
            Product data from Open Food Facts, a free, open database of packaged
            foods.
          </Txt>
        </>
      ) : (
        <>
          <View style={styles.product}>
            {product.image ? (
              <Image
                source={{ uri: product.image }}
                style={[styles.thumb, { backgroundColor: c.canvas }]}
                contentFit="contain"
              />
            ) : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{product.name}</Txt>
              <Txt variant="caption" tone="muted">
                {[product.brand, product.quantity].filter(Boolean).join(", ")}
              </Txt>
              <Txt variant="footnote" tone="subtle" num>
                Per 100 g: {formatNumber(product.per100.kcal)} kcal,{" "}
                {product.per100.protein} g protein
              </Txt>
            </View>
          </View>
          <Segmented
            value={portionOptions.some((o) => o.value === grams) ? grams : ""}
            onChange={setGrams}
            options={portionOptions}
          />
          <Field
            label="Amount"
            value={grams}
            onChangeText={setGrams}
            keyboardType="decimal-pad"
            unit="g"
          />
          {n && (
            <View style={[styles.stats, { backgroundColor: c.canvas }]}>
              <Stat
                value={formatNumber(n.kcal)}
                unit="kcal"
                label="Calories"
                color={DATA.calories}
                size="metricSm"
              />
              <Stat
                value={String(n.protein)}
                unit="g"
                label="Protein"
                color={DATA.protein}
                size="metricSm"
              />
              <Stat
                value={String(n.carbs)}
                unit="g"
                label="Carbs"
                color={DATA.carbs}
                size="metricSm"
              />
              <Stat
                value={String(n.fat)}
                unit="g"
                label="Fat"
                color={DATA.fat}
                size="metricSm"
              />
            </View>
          )}
          <Segmented value={meal} onChange={setMeal} options={MEAL_OPTIONS} />
          <Txt variant="footnote" tone="subtle">
            {product.source === "usda"
              ? "From USDA FoodData Central, the US government food database. No AI used."
              : product.source === "local"
                ? "Typical values from standard food tables. Recipes vary. No AI used."
                : "From the product label via Open Food Facts. No AI used."}
          </Txt>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  product: { flexDirection: "row", gap: SPACE.md, alignItems: "center" },
  other: { gap: SPACE.md, padding: 14, borderRadius: RADIUS.lg },
  thumb: { width: 64, height: 64, borderRadius: RADIUS.md },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACE.lg,
    padding: SPACE.md,
    borderRadius: 14,
  },
});
