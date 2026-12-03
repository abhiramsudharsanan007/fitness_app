// Web icons from public/fonts/ionicons-subset.woff2 (about 15 KB), built by
// scripts/make-icon-font.js with only the icons the app uses, instead of the
// full 381 KB Ionicons font and its 30 KB name list. An icon missing from the
// subset still works: the full icon set loads on first use, as its own chunk.
import type FullIoniconsType from "@expo/vector-icons/Ionicons";
import { ComponentProps, lazy, Suspense } from "react";
import { Text } from "react-native";

import { ICON_SUBSET } from "./icon-subset";

type Props = ComponentProps<typeof FullIoniconsType>;

const FullIonicons = lazy(() => import("@expo/vector-icons/Ionicons"));

export function Ionicons(props: Props) {
  const { name, size = 12, color, style } = props;
  const code = ICON_SUBSET[name];
  if (code === undefined) {
    return (
      <Suspense fallback={<Text style={{ width: size, height: size }} />}>
        <FullIonicons {...props} />
      </Suspense>
    );
  }
  return (
    <Text
      selectable={false}
      aria-hidden
      style={[{ fontFamily: "ionicons-subset", fontSize: size, lineHeight: size, color, fontWeight: "normal", fontStyle: "normal" }, style]}
    >
      {String.fromCodePoint(code)}
    </Text>
  );
}
