// Coach: ask the AI coach, or browse the exercise library. The chat lives in
// components/coach.
import Head from "expo-router/head";
import { useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chat, chatColumn } from "@/components/coach/Chat";
import { ExerciseList } from "@/components/train/ExerciseList";
import { Button, Row, Screen, Segmented, Txt } from "@/components/ui";
import { Backdrop } from "@/components/ui/Backdrop";
import { APP_NAME } from "@/constants/brand";
import { SPACE } from "@/constants/theme";
import { KEYBOARD_BEHAVIOR } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

export default function Coach() {
  const [tab, setTab] = useState<"chat" | "library">("chat");
  const chatCount = useStore((s) => s.chat.length);
  const clearChat = useStore((s) => s.clearChat);
  const { c } = useTheme();
  const { gutter, isWide } = useLayout();
  const insets = useSafeAreaInsets();

  const tabs = (
    <Segmented
      value={tab}
      onChange={setTab}
      options={[
        { value: "chat", label: "Ask the coach" },
        { value: "library", label: "Exercise library" },
      ]}
    />
  );

  if (tab === "library") {
    return (
      <Screen title="Coach">
        <View style={{ gap: SPACE.md, maxWidth: 760 }}>
          {tabs}
          <ExerciseList />
        </View>
      </Screen>
    );
  }

  // The chat manages its own scroll + composer, so it sits outside <Screen>'s scroll view.
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Backdrop />
      <Head>
        <title>{`Coach – ${APP_NAME}`}</title>
      </Head>
      <View style={{ paddingTop: insets.top + (isWide ? SPACE.xxl : SPACE.lg), paddingHorizontal: gutter }}>
        <View style={[chatColumn, { gap: SPACE.md, marginBottom: SPACE.md }]}>
          <Row gap={12} align="flex-end">
            <Txt variant="display" style={{ flex: 1 }} accessibilityRole="header">
              Coach
            </Txt>
            {chatCount > 0 && <Button label="New chat" variant="plain" onPress={clearChat} />}
          </Row>
          {tabs}
        </View>
      </View>
      {/* The message box rides above the keyboard on phones. */}
      <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={{ flex: 1 }}>
        <Chat />
      </KeyboardAvoidingView>
    </View>
  );
}
