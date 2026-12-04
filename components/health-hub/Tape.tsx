// Tape measurements on Progress → Body: waist, hips, chest, arm, thigh, neck
// and body fat, each with its change over about a month, plus waist-to-height
// and a body-fat estimate from the tape (lib/body.ts).
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { Button, Card, Field, Sheet, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { navyBodyFat, TAPE, TapeKey, tapeHistory, waistToHeight } from "@/lib/body";
import { formatNumber, relativeDay, todayKey } from "@/lib/date";
import { useStore } from "@/lib/store";
import { Head, styles, Tag, Vital } from "./Cards";

// For these, smaller is usually the goal; for the rest, change is just shown.
const DOWN_IS_GOOD: TapeKey[] = ["waist", "hip", "bodyFat"];

export function TapeCard() {
  const days = useStore((s) => s.days);
  const profile = useStore((s) => s.profile);
  const [open, setOpen] = useState(false);
  const hist = useMemo(() => TAPE.map((t) => ({ ...t, h: tapeHistory(days, t.key) })).filter((t) => t.h), [days]);
  const get = (k: TapeKey) => hist.find((t) => t.key === k)?.h?.latest.value;
  const wht = waistToHeight(get("waist"), profile.height);
  const navy = get("bodyFat") === undefined ? navyBodyFat(profile.sex, profile.height, get("waist"), get("neck"), get("hip")) : null;

  return (
    <Card style={{ flexGrow: 1 }}>
      <Head
        icon="resize"
        color={DATA.protein}
        title="Measurements"
        sub={hist.length ? "Change over about a month. The tape shows fat loss the scale can hide." : "Waist, hips, arms and more. Measure every two to four weeks, same time of day."}
        action={<Button label={hist.length ? "Log" : "Add"} accessibilityLabel="Log measurements" size="sm" variant="secondary" onPress={() => setOpen(true)} />}
      />
      {hist.length > 0 && (
        <View style={styles.vitals}>
          {hist.map(({ key, label, unit, h }) => {
            const ch = h!.change;
            const good = ch === null || ch === 0 ? null : DOWN_IS_GOOD.includes(key) ? ch < 0 : null;
            return (
              <Vital
                key={key}
                label={label}
                value={formatNumber(h!.latest.value, 1)}
                unit={unit}
                date={h!.latest.date}
                tag={ch ? <Tag label={`${ch > 0 ? "+" : ""}${formatNumber(ch, 1)} ${unit} since ${relativeDay(h!.before!.date)}`} tone={good === null ? "info" : good ? "good" : "watch"} /> : undefined}
              />
            );
          })}
        </View>
      )}
      {(wht || navy) && (
        <View style={{ gap: 4, marginTop: SPACE.md }}>
          {wht && (
            <Txt variant="caption" tone="muted">
              Waist-to-height {wht.ratio.toFixed(2)}: {wht.label.toLowerCase()} (under 0.50 is the usual aim).
            </Txt>
          )}
          {navy !== null && (
            <Txt variant="caption" tone="muted">
              Body fat estimated from the tape (US Navy method): about {formatNumber(navy, 1)}%, give or take 3–4%.
            </Txt>
          )}
        </View>
      )}
      <TapeSheet visible={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

function TapeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const today = todayKey();
  const day = useStore((s) => s.days[today]);
  const updateDay = useStore((s) => s.updateDay);
  const [vals, setVals] = useState<Partial<Record<TapeKey, string>>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setVals(Object.fromEntries(TAPE.map((t) => [t.key, day?.[t.key] === undefined ? "" : String(day[t.key])])));
    setError("");
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;
  const save = () => {
    const patch: Partial<Record<TapeKey, number | undefined>> = {};
    for (const t of TAPE) {
      const raw = (vals[t.key] ?? "").trim().replace(",", ".");
      if (!raw) {
        patch[t.key] = undefined;
        continue;
      }
      const n = parseFloat(raw);
      const [min, max] = t.key === "bodyFat" ? [3, 70] : t.key === "arm" ? [10, 80] : t.key === "neck" ? [15, 80] : t.key === "thigh" ? [20, 120] : [30, 250];
      if (!Number.isFinite(n) || n < min || n > max) return setError(`${t.label} should be between ${min} and ${max} ${t.unit}.`);
      patch[t.key] = Math.round(n * 10) / 10;
    }
    updateDay(today, patch);
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title="Measurements today" footer={<Button label="Save" full size="lg" onPress={save} />}>
      <Txt variant="caption" tone="muted">
        Measure on bare skin with the tape snug, not tight. Fill in what you measured.
      </Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {TAPE.map((t) => (
          <View key={t.key} style={{ flexBasis: "46%", flexGrow: 1 }}>
            <Field label={t.label} hint={t.hint} value={vals[t.key] ?? ""} onChangeText={(v) => (setVals({ ...vals, [t.key]: v }), setError(""))} keyboardType="decimal-pad" unit={t.unit} />
          </View>
        ))}
      </View>
      {error ? (
        <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : null}
    </Sheet>
  );
}
