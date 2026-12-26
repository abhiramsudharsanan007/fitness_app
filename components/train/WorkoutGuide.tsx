import { lazy, Suspense, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Button } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { mascotFor } from "./ExerciseMascot";
import { MascotPlayer } from "./MascotPlayer";
import { RepPacer } from "./RepPacer";
import { HoldTimer } from "./HoldTimer";

// A mascot guide opens without loading the full library or requesting photos.
const Reference = lazy(() => import("./ExerciseBrowser").then((module) => ({ default: module.ExerciseReference })));

export default function WorkoutGuide({ name, reps, weight = 0, durationSec, progress, initialPace, onProgress, onLog }: {
  name: string; reps: number | undefined; weight?: number; durationSec?: number; progress?: number; initialPace?: number;
  onProgress: (progress: number, pace?: number) => void;
  onLog: (count: number, weight: number, durationSec?: number) => void;
}) {
  const mascot = mascotFor(name);
  const [details, setDetails] = useState(false);
  const [pace, setPace] = useState<number | null>(null);
  const pacer = durationSec !== undefined
    ? <HoldTimer target={durationSec} initialProgress={progress} onProgress={onProgress} onLog={(actual) => onLog(0, weight, actual)} />
    : reps !== undefined ? <RepPacer reps={reps} weight={weight} initialProgress={progress} initialPace={initialPace} onProgress={onProgress} onPace={setPace} onLog={onLog} /> : null;

  if (!mascot) {
    return <Suspense fallback={<ActivityIndicator accessibilityLabel="Loading form instructions" />}>
      <Reference name={name} mascot pace={pace} hold={durationSec !== undefined}>{pacer}</Reference>
    </Suspense>;
  }

  return (
    <View style={{ gap: SPACE.sm }}>
      <MascotPlayer movement={mascot} pace={pace} />
      {pacer}
      <Button label={details ? "Hide form instructions" : "Show form instructions"} variant="plain" onPress={() => setDetails(!details)} />
      {details && <Suspense fallback={<ActivityIndicator accessibilityLabel="Loading form instructions" />}><Reference name={name} /></Suspense>}
    </View>
  );
}
