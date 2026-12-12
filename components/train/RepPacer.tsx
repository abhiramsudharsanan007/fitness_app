import * as Speech from "expo-speech";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Switch, View } from "react-native";

import { Button, Field, Meter, Row, Segmented, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

const TEMPOS = [{ value: 2, label: "2 sec" }, { value: 3, label: "3 sec" }, { value: 4, label: "4 sec" }];

export function RepPacer({
  reps,
  weight,
  initialProgress = 0,
  initialPace = 3,
  onProgress,
  onPace,
  onLog,
}: {
  reps: number;
  weight: number;
  initialProgress?: number;
  initialPace?: number;
  onProgress: (progress: number, pace: number) => void;
  onPace: (seconds: number | null) => void;
  onLog: (reps: number, weight: number) => void;
}) {
  const { c } = useTheme();
  const target = Math.max(1, Math.min(100, Math.round(reps) || 1));
  const [sound, setSound] = useState(false);
  const [seconds, setSeconds] = useState(initialPace);
  const [count, setCount] = useState(Math.min(initialProgress, target));
  const [running, setRunning] = useState(false);
  const [review, setReview] = useState(initialProgress >= target);
  const [actual, setActual] = useState(String(Math.min(initialProgress, target)));
  const [load, setLoad] = useState(String(weight));
  const [voiceError, setVoiceError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const usedVoice = useRef(false);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (usedVoice.current) {
      usedVoice.current = false;
      void Speech.stop().catch(() => {});
    }
  }, []);

  const halt = useCallback(() => {
    clear();
    onPace(null);
    setRunning(false);
  }, [clear, onPace]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") halt();
    });
    return () => {
      subscription.remove();
      clear();
    };
  }, [halt, clear]);

  const start = () => {
    if (timer.current !== null) return;
    clear();
    const resumeAt = count >= target ? 0 : count;
    setCount(resumeAt);
    onProgress(resumeAt, seconds);
    setReview(false);
    setVoiceError(false);
    setRunning(true);
    onPace(seconds);
    if (sound) {
      usedVoice.current = true;
      Speech.speak("Ready", { onError: () => setVoiceError(true) });
    }
    const advance = (rep: number) => {
      setCount(rep);
      onProgress(rep, seconds);
      if (sound) Speech.speak(String(rep), { onError: () => setVoiceError(true) });
      if (rep < target) {
        timer.current = setTimeout(() => advance(rep + 1), seconds * 1000);
      } else {
        timer.current = null;
        setRunning(false);
        onPace(null);
        // Let the last spoken number finish when the guide unmounts.
        usedVoice.current = false;
        setActual(String(rep));
        setReview(true);
      }
    };
    timer.current = setTimeout(() => advance(resumeAt + 1), seconds * 1000);
  };

  const showReview = () => {
    halt();
    setActual(String(count || (running ? 0 : target)));
    setReview(true);
  };
  const actualReps = Number(actual);
  const actualWeight = Number(load.replace(",", "."));
  const valid = Number.isInteger(actualReps) && actualReps >= 1 && actualReps <= 100 && load.trim() !== "" && Number.isFinite(actualWeight) && actualWeight >= 0 && actualWeight <= 1000;

  if (review) return (
    <View style={{ gap: SPACE.sm }}>
      <Txt variant="bodyStrong">Review set</Txt>
      <Txt variant="caption" tone="muted">Enter the reps you completed and the weight you used.</Txt>
      <Row gap={SPACE.sm} wrap>
        <View style={{ flex: 1, minWidth: 100 }}><Field label="Actual reps" value={actual} onChangeText={setActual} keyboardType="number-pad" maxLength={3} /></View>
        <View style={{ flex: 1, minWidth: 100 }}><Field label="Weight used" unit="kg" value={load} onChangeText={setLoad} keyboardType="decimal-pad" maxLength={8} /></View>
      </Row>
      <Row gap={SPACE.sm} wrap>
        <Button label="Save set" disabled={!valid} onPress={() => { if (valid) onLog(actualReps, actualWeight); }} />
        <Button label="Back to counter" variant="plain" onPress={() => setReview(false)} />
      </Row>
    </View>
  );
  return (
    <View style={{ gap: SPACE.sm, borderRadius: RADIUS.md, padding: SPACE.sm, backgroundColor: c.raised }}>
      <Row gap={SPACE.xs}>
        <Txt variant="bodyStrong" style={{ flex: 1 }}>Rep counter</Txt>
        <Txt variant="metricSm" num accessibilityLiveRegion={sound ? "none" : "polite"} accessibilityLabel={`${count} of ${target} reps`}>{count} / {target}</Txt>
      </Row>
      <Meter label="Set progress" height={5} value={count} max={target} color={c.primary} />
      <Row gap={SPACE.sm}>
        <Txt variant="captionStrong" style={{ flex: 1 }}>Spoken count</Txt>
        <Switch accessibilityLabel="Spoken count" value={sound} onValueChange={setSound} disabled={running} trackColor={{ true: c.primary }} />
      </Row>
      {running
        ? <Txt variant="caption" tone="muted">{seconds} seconds per rep</Txt>
        : <Row gap={SPACE.xs} wrap><Txt variant="captionStrong" tone="muted" style={{ flex: 1 }}>Time per rep</Txt><Segmented value={seconds} onChange={(value) => { setSeconds(value); onProgress(count, value); }} options={TEMPOS} /></Row>}
      <Row gap={SPACE.sm} wrap>
        <Button label={running ? "Stop and review" : count >= target ? "Start over" : count > 0 ? "Resume count" : "Start count"} onPress={running ? showReview : start} />
        {running && <Button label="Pause count" variant="secondary" onPress={halt} />}
        {!running && <Button label={count > 0 ? "Review set" : "Log manually"} onPress={showReview} variant="secondary" />}
      </Row>
      {voiceError && <Txt variant="caption" tone="muted">Speech is unavailable on this device. Follow the count on screen.</Txt>}
    </View>
  );
}
