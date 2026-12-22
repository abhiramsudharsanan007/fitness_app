// Native (Android/iOS) barcode and QR scanning with expo-camera's built-in
// scanner. The web version lives in BarcodeScanner.web.tsx; keep them in step.
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { Vibration, View } from "react-native";

import { CamButton, CamHint, CamRound, camStyles, NoCamera, Viewfinder } from "./CameraParts";

export function BarcodeScanner({ onCode, onType }: { onCode: (code: string) => void; onType: () => void }) {
  const [permission, ask] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const done = useRef(false);
  const controls = (
    <View style={camStyles.controls}>
      <CamButton label="Type the number" icon="keypad-outline" onPress={onType} />
    </View>
  );

  if (permission && !permission.granted) {
    return (
      <View style={camStyles.side}>
        <NoCamera action={permission.canAskAgain ? <CamButton label="Allow camera" icon="camera-outline" onPress={ask} /> : undefined}>
          Allow the camera to scan barcodes and QR codes. The picture never leaves your phone; only the number is looked up.
        </NoCamera>
        {controls}
      </View>
    );
  }
  return (
    <View style={camStyles.side}>
      <Viewfinder>
        {permission ? (
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "qr"] }}
            onBarcodeScanned={({ data }) => {
              if (done.current || !data) return;
              done.current = true;
              Vibration.vibrate(60);
              onCode(data);
            }}
          />
        ) : null}
        <View pointerEvents="none" style={[camStyles.aim, { borderColor: "#fff" }]} />
        <View style={camStyles.corner}>
          <CamRound icon={torch ? "flashlight" : "flashlight-outline"} label={torch ? "Turn the torch off" : "Turn the torch on"} on={torch} onPress={() => setTorch(!torch)} />
        </View>
      </Viewfinder>
      <CamHint>Point at a barcode or QR code. Either is picked up automatically.</CamHint>
      {controls}
    </View>
  );
}
