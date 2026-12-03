// "Photo" step: take or choose a picture of the plate, add an optional note,
// then the AI estimates it.
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { lazy, Suspense, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { Button, Field, Row, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { PreparedPhoto, preparePhoto } from "@/lib/photo";
import { DropZone } from "./DropZone";
import { Loading } from "./Loading";

// Loaded only when first used, so opening Eat stays quick.
const PhotoCamera = lazy(() => import("../PhotoCamera").then((m) => ({ default: m.PhotoCamera })));

const liveCameraSupported = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

export function PhotoMeal({
  photo,
  onPhoto,
  note,
  onNote,
  error,
  onError,
  busy,
  onEstimate,
}: {
  photo: PreparedPhoto | null;
  onPhoto: (p: PreparedPhoto | null) => void;
  note: string;
  onNote: (t: string) => void;
  error: string;
  onError: (e: string) => void;
  /** True while the estimate is running. */
  busy: boolean;
  onEstimate: () => void;
}) {
  const [camera, setCamera] = useState(false);
  const [picking, setPicking] = useState(false);

  // In the browser, open the camera inside the page (laptop webcams and phones alike).
  const webCamera = Platform.OS === "web" && liveCameraSupported();

  const pick = async (useCamera: boolean) => {
    onError("");
    const perm = useCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return onError("Allow photo access to log a meal from a picture.");
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, allowsEditing: false };
    const res = useCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = res.assets?.[0];
    if (res.canceled || !a) return;
    try {
      setPicking(true);
      onPhoto(await preparePhoto(a.uri, a.width, a.height));
    } catch (e) {
      onError(e instanceof Error ? e.message : "Couldn't read that photo.");
    } finally {
      setPicking(false);
    }
  };

  const takePhoto = () => (webCamera ? setCamera(true) : pick(true));

  return (
    <View style={{ gap: SPACE.md }}>
      {photo ? (
        <View style={{ gap: SPACE.sm }}>
          <View style={styles.photoWrap}>
            <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
            <Pressable
              onPress={() => onPhoto(null)}
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              style={[styles.photoClose, { backgroundColor: "rgba(0,0,0,0.55)" }]}
            >
              <Ionicons name="close" size={18} color="#fff" />
            </Pressable>
          </View>
          <Field
            value={note}
            onChangeText={onNote}
            placeholder="Add a note (optional), e.g. “I ate half” or “cooked in ghee”"
            error={error}
          />
        </View>
      ) : camera ? (
        <Suspense fallback={<Loading />}>
          <PhotoCamera
            onShot={(p) => {
              setCamera(false);
              onError("");
              onPhoto(p);
            }}
            onCancel={() => setCamera(false)}
          />
        </Suspense>
      ) : (
        <DropZone
          icon="camera-outline"
          title="Snap your plate"
          body="Each dish is recognised and its portion estimated. Photos are shrunk on your device first, so each one costs about as much as a short message."
          label={webCamera ? "Take a photo of your meal" : "Choose a photo of your meal"}
          onPress={() => (webCamera ? setCamera(true) : pick(false))}
        >
          {error ? (
            <Txt variant="caption" tone="danger">
              {error}
            </Txt>
          ) : null}
        </DropZone>
      )}
      <Row gap={10} wrap>
        {photo ? (
          <Button label="Estimate from photo" icon="sparkles" onPress={onEstimate} loading={busy} />
        ) : (
          !camera && (
            <>
              <Button label="Take photo" icon="camera-outline" onPress={takePhoto} />
              <Button label="Choose photo" icon="image-outline" variant="secondary" onPress={() => pick(false)} loading={picking} />
            </>
          )
        )}
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  photoWrap: { borderRadius: RADIUS.lg, overflow: "hidden", aspectRatio: 4 / 3, maxHeight: 320 },
  photo: { width: "100%", height: "100%" },
  photoClose: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
