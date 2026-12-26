// The bar under the chat: attach a photo, type a question, send.
import { Image } from "expo-image";
import { Platform, StyleSheet, TextInput, View } from "react-native";

import { IconButton, Row, StickyBar, Txt } from "@/components/ui";
import { RADIUS, TYPE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { inputText } from "@/lib/input-text";

export type Attachment = { uri: string; b64: string; mime: string };

export function Composer({
  value,
  onChangeText,
  image,
  onRemoveImage,
  onPick,
  onSend,
}: {
  value: string;
  onChangeText: (t: string) => void;
  image: Attachment | null;
  onRemoveImage: () => void;
  /** `true` opens the camera, `false` the photo library. */
  onPick: (camera: boolean) => void;
  onSend: () => void;
}) {
  const { c } = useTheme();
  return (
    <StickyBar>
      <View style={{ flex: 1, gap: 8 }}>
        {image && (
          <Row gap={8}>
            <Image source={{ uri: image.uri }} style={styles.preview} contentFit="cover" />
            <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
              Photo attached
            </Txt>
            <IconButton icon="close" label="Remove photo" size={28} onPress={onRemoveImage} />
          </Row>
        )}
        <Row gap={8} align="flex-end">
          <IconButton icon="image-outline" label="Attach a photo" size={40} onPress={() => onPick(false)} />
          {Platform.OS !== "web" && <IconButton icon="camera-outline" label="Take a photo" size={40} onPress={() => onPick(true)} />}
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder="Ask your coach"
            placeholderTextColor={c.inkSubtle}
            multiline
            onKeyPress={(e) => {
              // Enter sends on web; Shift+Enter makes a new line.
              const ne = e.nativeEvent as { key: string; shiftKey?: boolean };
              if (Platform.OS === "web" && ne.key === "Enter" && !ne.shiftKey) {
                (e as unknown as { preventDefault: () => void }).preventDefault();
                onSend();
              }
            }}
            style={inputText(
              TYPE.body,
              styles.input,
              { color: c.ink, backgroundColor: c.surface, borderColor: c.hairline },
              Platform.OS === "web" && ({ outlineStyle: "none" } as object),
            )}
          />
          <IconButton icon="arrow-up" label="Send" tone="primary" size={40} onPress={onSend} />
        </Row>
      </View>
    </StickyBar>
  );
}

const styles = StyleSheet.create({
  preview: { width: 40, height: 40, borderRadius: RADIUS.sm },
  input: { flex: 1, borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingTop: 9, paddingBottom: 9, minHeight: 40, maxHeight: 120 },
});
