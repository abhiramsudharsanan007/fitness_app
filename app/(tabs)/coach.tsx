// Coach: ask the AI coach, or browse the exercise library. The chat lives in
// components/coach.
import Head from "expo-router/head";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chat, chatColumn } from "@/components/coach/Chat";
import { Button, ConfirmSheet, Row, Txt } from "@/components/ui";
import { Backdrop } from "@/components/ui/Backdrop";
import { APP_NAME } from "@/constants/brand";
import { SPACE } from "@/constants/theme";
import { KEYBOARD_BEHAVIOR } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

export default function Coach() {
  const chatCount = useStore((s) => s.chat.length);
  const clearChat = useStore((s) => s.clearChat);
  const [reset, setReset] = useState(false);
  const [session, setSession] = useState(0);
  const { c } = useTheme();
  const { gutter, isWide } = useLayout();
  const insets = useSafeAreaInsets();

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
            {chatCount > 0 && <Button label="New chat" icon="add" variant="plain" onPress={() => setReset(true)} />}
          </Row>
          <Row gap={SPACE.sm} wrap>
            <Button label="Plan with AI" icon="sparkles" variant="secondary" onPress={() => router.navigate({ pathname: "/train", params: { planner: "week" } })} />
            <Button label="Exercise library" variant="secondary" onPress={() => router.navigate({ pathname: "/train", params: { library: "1" } })} />
          </Row>
        </View>
      </View>
      {/* The message box rides above the keyboard on phones. */}
      <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={{ flex: 1 }}>
        <Chat key={session} />
      </KeyboardAvoidingView>
      <ConfirmSheet visible={reset} title="Start a new chat?" body="This clears the current conversation." confirmLabel="Start new chat" destructive
        onClose={() => setReset(false)} onConfirm={() => { clearChat(); setSession((current) => current + 1); setReset(false); }} />
    </View>
  );
}
