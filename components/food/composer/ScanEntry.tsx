// "Scan" step: the way into the barcode / QR sheet. No AI involved.
import { View } from "react-native";

import { Button } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { DropZone } from "./DropZone";

export function ScanEntry({ onScan }: { onScan: () => void }) {
  return (
    <View style={{ gap: SPACE.md }}>
      <DropZone
        icon="barcode-outline"
        title="Scan a packet"
        body="Barcode or QR code, picked up automatically. Exact label values from Open Food Facts, a free database of over three million products. No AI needed."
        label="Scan a barcode or QR code"
        onPress={onScan}
      />
      <Button label="Scan or type a code" icon="barcode-outline" onPress={onScan} />
    </View>
  );
}
