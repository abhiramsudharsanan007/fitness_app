// The row under the photo camera: library, shutter, switch camera.
import { Pressable, StyleSheet, View } from "react-native";

import { CamRound } from "./CameraParts";

export function Shutter({ ready, onShoot, onLibrary, onFlip }: { ready: boolean; onShoot: () => void; onLibrary: () => void; onFlip?: () => void }) {
  return (
    <View style={styles.row}>
      <CamRound icon="images-outline" label="Choose a photo" size={52} onPress={onLibrary} />
      <Pressable
        onPress={onShoot}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel="Take photo"
        accessibilityState={{ disabled: !ready }}
        style={({ pressed }) => [styles.shutter, { opacity: ready ? 1 : 0.4, transform: [{ scale: pressed ? 0.92 : 1 }] }]}
      >
        <View style={styles.dot} />
      </Pressable>
      {onFlip ? <CamRound icon="camera-reverse-outline" label="Switch camera" size={52} onPress={onFlip} /> : <View style={{ width: 52 }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 76, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 44 },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  dot: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },
});
