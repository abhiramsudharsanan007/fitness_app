// The full-screen camera on Eat: photograph a meal or scan a packet, and a way
// over to Search. It only captures; MealComposer decides what happens next.
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconName, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import type { PreparedPhoto } from "@/lib/photo";
import { BarcodeScanner } from "./BarcodeScanner";
import { CamRound } from "./CameraParts";
import { PhotoCamera } from "./PhotoCamera";

export type CameraMode = "photo" | "barcode";

const MODES: { key: CameraMode | "search"; label: string; icon: IconName }[] = [
  { key: "photo", label: "Photo", icon: "camera-outline" },
  { key: "barcode", label: "Barcode", icon: "barcode-outline" },
  { key: "search", label: "Search", icon: "search" },
];

export function FoodCamera({
  mode,
  onMode,
  onShot,
  onLibrary,
  onCode,
  onType,
  onSearch,
  onClose,
}: {
  mode: CameraMode;
  onMode: (m: CameraMode) => void;
  onShot: (photo: PreparedPhoto) => void;
  onLibrary: () => void;
  onCode: (code: string) => void;
  /** Type a barcode number instead. */
  onType: () => void;
  onSearch: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View accessibilityViewIsModal style={[styles.page, { paddingTop: insets.top + SPACE.sm, paddingBottom: insets.bottom + SPACE.md }]}>
        <View style={styles.head}>
          <CamRound icon="close" label="Close camera" onPress={onClose} />
          <Txt variant="bodyStrong" color="#fff" center accessibilityRole="header" style={{ flex: 1 }}>
            {mode === "photo" ? "Snap your meal" : "Scan a packet"}
          </Txt>
          <View style={{ width: 44 }} />
        </View>
        {mode === "photo" ? <PhotoCamera onShot={onShot} onLibrary={onLibrary} /> : <BarcodeScanner onCode={onCode} onType={onType} />}
        <View style={styles.modes}>
          {MODES.map(({ key, label, icon }) => {
            const on = key === mode;
            const fg = on ? "#17131f" : "#fff";
            return (
              <Pressable
                key={key}
                onPress={() => (key === "search" ? onSearch() : onMode(key))}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: on }}
                aria-pressed={key === "search" ? undefined : on}
                style={[styles.mode, on && { backgroundColor: "#fff" }]}
              >
                <Ionicons name={icon} size={18} color={fg} />
                <Txt variant="captionStrong" color={fg}>{label}</Txt>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#0b0910", paddingHorizontal: SPACE.md, gap: SPACE.md },
  head: { flexDirection: "row", alignItems: "center", gap: SPACE.sm },
  modes: { flexDirection: "row", alignSelf: "center", width: "100%", maxWidth: 420, padding: 4, borderRadius: RADIUS.pill, backgroundColor: "#221e33" },
  mode: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: RADIUS.pill },
});
