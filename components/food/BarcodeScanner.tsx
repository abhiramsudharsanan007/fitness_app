// Native (Android/iOS) barcode and QR scanning with expo-camera's built-in scanner.
import { Ionicons } from "@/components/ui/Icon";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { Pressable, Vibration, View } from "react-native";

import { Button, Txt } from "@/components/ui";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export const scannerSupported = () => true;

export function BarcodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const { c } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const done = useRef(false);

  if (!permission) return null;
  if (!permission.granted) {
    return (
      <View
        style={{
          gap: 10,
          padding: 14,
          borderRadius: RADIUS.lg,
          backgroundColor: c.canvas,
        }}
      >
        <Txt variant="caption" tone="muted">
          Allow the camera to scan barcodes and QR codes. The picture never
          leaves your phone; only the number is looked up.
        </Txt>
        {permission.canAskAgain ? (
          <Button
            label="Allow camera"
            size="sm"
            icon="camera"
            onPress={requestPermission}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          borderRadius: RADIUS.lg,
          overflow: "hidden",
          backgroundColor: "#000",
          aspectRatio: 4 / 3,
        }}
      >
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{
            barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "qr"],
          }}
          onBarcodeScanned={({ data }) => {
            if (done.current || !data) return;
            done.current = true;
            Vibration.vibrate(60);
            onCode(data);
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: "10%",
            right: "10%",
            top: "30%",
            bottom: "30%",
            borderWidth: 2,
            borderColor: "#fff",
            borderRadius: 12,
          }}
        />
        <Pressable
          onPress={() => setTorch((t) => !t)}
          accessibilityRole="button"
          accessibilityLabel={
            torch ? "Turn the torch off" : "Turn the torch on"
          }
          style={{
            position: "absolute",
            top: 10,
            right: 10,
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: torch ? "#fff" : "rgba(0,0,0,0.5)",
          }}
        >
          <Ionicons
            name={torch ? "flashlight" : "flashlight-outline"}
            size={20}
            color={torch ? "#000" : "#fff"}
          />
        </Pressable>
      </View>
      <Txt variant="caption" tone="muted">
        Point at a barcode or QR code. Either is picked up automatically.
      </Txt>
    </View>
  );
}
