import { Image } from "expo-image";
import { type ReactNode, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Row, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { Exercise } from "@/lib/api";

function ReferencePhotos({ exercise, images }: { exercise: Exercise; images: string[] }) {
  const { c } = useTheme();
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState<number[]>([]);
  const source = images[frame];
  const frameCount = images.length;

  useEffect(() => {
    if (!playing || frameCount < 2) return;
    const timer = setInterval(() => setFrame((i) => (i + 1) % frameCount), 1250);
    return () => clearInterval(timer);
  }, [playing, frameCount]);

  return (
    <View style={{ gap: SPACE.sm }}>
      <View style={[styles.media, { backgroundColor: c.raised, borderColor: c.hairline }]}>
        {source && !failed.includes(frame) ? (
          <Image
            source={{ uri: source }}
            contentFit="contain"
            style={StyleSheet.absoluteFill}
            accessibilityLabel={`${exercise.name}, position ${frame + 1} of ${frameCount}`}
            onError={() => setFailed((list) => list.includes(frame) ? list : [...list, frame])}
          />
        ) : (
          <Txt tone="muted" center style={{ padding: SPACE.md }}>This position couldn’t load. The form steps are below.</Txt>
        )}
      </View>
      {frameCount > 1 && (
        <Row gap={SPACE.xs} wrap>
          <Button label={playing ? "Pause demo" : "Play demo"} size="sm" icon={playing ? undefined : "play"} onPress={() => setPlaying(!playing)} />
          {images.map((image, i) => (
            <Button key={image} label={`Position ${i + 1}`} variant={frame === i ? "secondary" : "plain"} size="sm" onPress={() => { setPlaying(false); setFrame(i); }} />
          ))}
        </Row>
      )}
    </View>
  );
}

export function ExerciseDetails({ exercise, children }: { exercise: Exercise; children?: ReactNode }) {
  const { c } = useTheme();
  const [showPhotos, setShowPhotos] = useState(false);
  const images = exercise.images?.length ? exercise.images : exercise.gifUrl ? [exercise.gifUrl] : [];
  return (
    <View style={{ gap: SPACE.sm }}>
      {children}
      <Txt variant="captionStrong" tone="muted">{exercise.target} · {exercise.equipment}{exercise.level ? ` · ${exercise.level}` : ""}</Txt>
      {exercise.instructions.length > 0 && (
        <View style={{ gap: SPACE.xs }}>
          <Txt variant="bodyStrong">How to do it</Txt>
          {exercise.instructions.map((line, i) => (
            <Row key={i} gap={SPACE.sm} align="flex-start">
              <Txt variant="captionStrong" color={c.primary}>{i + 1}.</Txt>
              <Txt variant="caption" tone="muted" style={{ flex: 1 }}>{line}</Txt>
            </Row>
          ))}
        </View>
      )}
      {images.length > 0 && (
        <Button
          label={showPhotos ? "Hide reference photos" : "Show reference photos"}
          variant="plain"
          size="sm"
          onPress={() => setShowPhotos(!showPhotos)}
        />
      )}
      {showPhotos && <ReferencePhotos exercise={exercise} images={images} />}
    </View>
  );
}

const styles = StyleSheet.create({
  media: { height: 185, borderRadius: RADIUS.lg, borderWidth: 1, overflow: "hidden", justifyContent: "center" },
});
