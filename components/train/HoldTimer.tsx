import { useCallback, useEffect, useState } from "react";
import { AppState, View } from "react-native";

import { Button, Field, Row, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import { formatDuration } from "@/lib/date";

export function HoldTimer({ target, initialProgress = 0, onProgress, onLog }: {
  target: number; initialProgress?: number; onProgress: (seconds: number) => void; onLog: (duration: number) => void;
}) {
  const [started, setStarted] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(Math.min(initialProgress, target));
  const [actual, setActual] = useState<string | null>(initialProgress >= target ? String(target) : null);
  const now = useNow(started !== null, 200);
  const seconds = started === null ? elapsed : Math.min(target, elapsed + Math.max(0, Math.floor((now - started) / 1000)));
  const pause = useCallback(() => {
    if (started === null) return;
    const progress = Math.min(target, elapsed + Math.max(0, Math.floor((Date.now() - started) / 1000)));
    setElapsed(progress);
    setStarted(null);
    onProgress(progress);
  }, [elapsed, onProgress, started, target]);
  useEffect(() => {
    if (started === null) return;
    onProgress(seconds);
    if (seconds >= target) {
      setElapsed(target);
      setStarted(null);
      setActual(String(target));
    }
  }, [onProgress, seconds, started, target]);
  useEffect(() => {
    if (started === null) return;
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") pause();
    });
    return () => listener.remove();
  }, [pause, started]);
  const duration = Number(actual);
  return (
    <View style={{ gap: SPACE.sm }}>
      <Txt variant="bodyStrong">Set timer</Txt>
      {actual !== null ? (
        <>
          <Field label="Actual seconds" value={actual} onChangeText={setActual} keyboardType="number-pad" maxLength={4} />
          <Row gap={SPACE.sm} wrap>
            <Button label="Save timed set" disabled={!Number.isInteger(duration) || duration < 1 || duration > 7200} onPress={() => onLog(duration)} />
            <Button label="Back to timer" variant="plain" onPress={() => setActual(null)} />
          </Row>
        </>
      ) : (
        <>
          <Txt variant="metricSm" num>{formatDuration(Math.max(0, target - seconds))}</Txt>
          <Row gap={SPACE.sm} wrap>
            <Button label={started !== null ? "Stop and review" : elapsed === 0 ? "Start timer" : elapsed < target ? "Resume timer" : "Start over"} onPress={() => {
              if (started === null) {
                if (elapsed >= target) { setElapsed(0); onProgress(0); }
                setStarted(Date.now());
              } else { pause(); setActual(String(seconds)); }
            }} />
            {started !== null && <Button label="Pause timer" variant="secondary" onPress={pause} />}
            {started === null && <Button label={elapsed ? "Review timed set" : "Log time manually"} variant="secondary" onPress={() => setActual(String(elapsed || target))} />}
          </Row>
        </>
      )}
    </View>
  );
}
