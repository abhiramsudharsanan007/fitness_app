// Meal photos on Android and iOS, with expo-camera. The web version lives in
// PhotoCamera.web.tsx; keep the two in step.
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { View } from "react-native";

import { preparePhoto, PreparedPhoto } from "@/lib/photo";
import { CamButton, CamHint, camStyles, NoCamera, Viewfinder } from "./CameraParts";
import { Shutter } from "./Shutter";

export function PhotoCamera({ onShot, onLibrary }: { onShot: (photo: PreparedPhoto) => void; onLibrary: () => void }) {
  const camera = useRef<CameraView>(null);
  const [permission, ask] = useCameraPermissions();
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const shoot = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const shot = await camera.current?.takePictureAsync({ quality: 0.8 });
      if (!shot) throw new Error("No picture");
      onShot(await preparePhoto(shot.uri, shot.width, shot.height));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  if (permission && !permission.granted) {
    return (
      <View style={camStyles.side}>
        <NoCamera action={permission.canAskAgain ? <CamButton label="Allow camera" icon="camera-outline" onPress={ask} /> : undefined}>
          {permission.canAskAgain
            ? "Allow the camera to photograph your meals."
            : "Camera access is off. Turn it on for Zenith in your phone's settings, or choose a photo."}
        </NoCamera>
        <Shutter ready={false} onShoot={shoot} onLibrary={onLibrary} />
      </View>
    );
  }
  return (
    <View style={camStyles.side}>
      <Viewfinder>
        {permission ? <CameraView ref={camera} style={{ flex: 1 }} facing={facing} onCameraReady={() => setReady(true)} /> : null}
      </Viewfinder>
      <CamHint warn={failed}>{failed ? "That didn't work. Try again." : "Fit the whole plate in the picture."}</CamHint>
      <Shutter ready={ready && !busy} onShoot={shoot} onLibrary={onLibrary} onFlip={() => setFacing(facing === "back" ? "front" : "back")} />
    </View>
  );
}
