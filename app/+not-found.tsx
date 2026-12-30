// An address that doesn't exist: say so, and lead back into the app.
import { View } from "react-native";

import { Button, Screen, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useGoHome } from "@/hooks/use-home";

export default function NotFound() {
  const goHome = useGoHome();
  return (
    <Screen title="Page not found">
      <View style={{ gap: SPACE.lg, alignItems: "flex-start" }}>
        <Txt tone="muted">The address may be mistyped, or the page has moved.</Txt>
        <Button label="Open Zenith" size="lg" onPress={goHome} />
      </View>
    </Screen>
  );
}
