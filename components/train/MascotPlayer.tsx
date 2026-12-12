import { useEffect, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";

import { Button, Row, Segmented } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { ExerciseMascot, type MascotMove } from "./ExerciseMascot";

const POSES: { label: string; value: "start" | "middle" }[] = [
  { label: "Start pose", value: "start" },
  { label: "Mid-rep pose", value: "middle" },
];

export function MascotPlayer({ movement, pace = null }: { movement: MascotMove; pace?: number | null }) {
  const reducedMotion = useReducedMotion();
  const [pose, setPose] = useState<"start" | "middle">("start");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (pace !== null) {
      setPlaying(false);
      setPose("start");
    }
  }, [pace]);

  return (
    <>
      <ExerciseMascot movement={movement} seconds={pace ?? (playing ? 3 : null)} middle={pace === null && pose === "middle"} />
      {pace === null && (
        <Row gap={SPACE.xs} wrap>
          {!reducedMotion && (
            <Button
              label={playing ? "Pause mascot" : "Play mascot"}
              icon={playing ? undefined : "play"}
              size="sm"
              variant="secondary"
              onPress={() => setPlaying(!playing)}
            />
          )}
          <Segmented value={pose} onChange={(next) => { setPlaying(false); setPose(next); }} options={POSES} />
        </Row>
      )}
    </>
  );
}
