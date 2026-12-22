// "Camera" step on the card: the way into the full-screen camera, and the
// photo while the AI estimates it (or to try again if that failed).
import { Image } from "expo-image";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Button, Field, Row, Txt } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { PreparedPhoto } from "@/lib/photo";
import { DropZone } from "./DropZone";

export function PhotoMeal({
  photo,
  note,
  onNote,
  error,
  busy,
  onEstimate,
  onDiscard,
  onSnap,
  onLibrary,
  onScan,
}: {
  photo: PreparedPhoto | null;
  note: string;
  onNote: (t: string) => void;
  error: string;
  /** True while the estimate is running. */
  busy: boolean;
  onEstimate: () => void;
  onDiscard: () => void;
  onSnap: () => void;
  onLibrary: () => void;
  onScan: () => void;
}) {
  if (photo) {
    return (
      <View style={{ gap: SPACE.md }}>
        <View style={styles.wrap}>
          <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" accessibilityLabel="Your meal photo" />
          {busy && (
            <View style={styles.busy} accessibilityLiveRegion="polite">
              <ActivityIndicator color="#fff" />
              <Txt variant="bodyStrong" color="#fff">Working out what’s on the plate</Txt>
            </View>
          )}
        </View>
        {!busy && (
          <Field label="Add a note (optional)" value={note} onChangeText={onNote} placeholder="e.g. I ate half, or cooked in ghee" maxLength={300} error={error} />
        )}
        <Row gap={10} wrap>
          {!busy && <Button label="Estimate again" icon="sparkles" onPress={onEstimate} />}
          <Button label={busy ? "Cancel" : "Remove photo"} variant="plain" onPress={onDiscard} />
        </Row>
      </View>
    );
  }
  return (
    <View style={{ gap: SPACE.md }}>
      <DropZone
        icon="camera-outline"
        title="Snap your plate"
        body="Zenith recognises each dish and estimates the portion. You check it before it’s added."
        label="Take a photo of your meal"
        onPress={onSnap}
      >
        {error ? <Txt variant="caption" tone="danger">{error}</Txt> : null}
      </DropZone>
      <Row gap={10} wrap>
        <Button label="Choose a photo" icon="images-outline" variant="secondary" onPress={onLibrary} />
        <Button label="Scan a barcode" icon="barcode-outline" variant="secondary" onPress={onScan} />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: RADIUS.lg, overflow: "hidden", aspectRatio: 4 / 3, maxHeight: 320 },
  photo: { width: "100%", height: "100%" },
  busy: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", gap: 12, padding: SPACE.md, backgroundColor: "rgba(12,8,24,0.62)" },
});
