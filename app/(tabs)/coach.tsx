import { Ionicons } from "@/components/ui/Icon";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ExerciseList } from "@/components/train/ExerciseList";
import { Button, IconButton, Screen, Segmented, StickyBar, Txt } from "@/components/ui";
import { RADIUS, SPACE, TYPE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { aiGenerate } from "@/lib/api";
import { COACH_RULES, coachContext } from "@/lib/coach";
import { ChatMessage, useStore } from "@/lib/store";

const SUGGESTIONS = [
  "How did my last 7 days go?",
  "What should I eat tonight to hit my protein?",
  "Plan a 45-minute upper-body workout",
  "Is my calorie target right for my goal?",
];

/** Light formatting for model replies: bullets and bold markers. */
function Reply({ text }: { text: string }) {
  const lines = text.replace(/\*\*(.+?)\*\*/g, "$1").split("\n").filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()));
  return (
    <View style={{ gap: 6 }}>
      {lines.map((line, i) => {
        const bullet = /^\s*[-*•]\s+/.test(line);
        const clean = line.replace(/^\s*[-*•]\s+/, "").replace(/^#+\s*/, "");
        if (!clean.trim()) return null;
        return bullet ? (
          <View key={i} style={{ flexDirection: "row", gap: 8, paddingLeft: 2 }}>
            <Txt tone="muted">•</Txt>
            <Txt style={{ flex: 1 }}>{clean}</Txt>
          </View>
        ) : (
          <Txt key={i}>{clean}</Txt>
        );
      })}
    </View>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  const { c } = useTheme();
  const mine = m.role === "user";
  return (
    <View style={[styles.bubbleRow, mine && { justifyContent: "flex-end" }]}>
      <View
        style={[
          styles.bubble,
          mine
            ? { backgroundColor: c.primary, borderBottomRightRadius: 6 }
            : { backgroundColor: c.surface, borderColor: c.hairline, borderWidth: 1, borderBottomLeftRadius: 6 },
        ]}
      >
        {m.imageUri ? <Image source={{ uri: m.imageUri }} style={styles.bubbleImg} contentFit="cover" /> : null}
        {mine ? <Txt tone="onPrimary">{m.text}</Txt> : <Reply text={m.text} />}
      </View>
    </View>
  );
}

function Chat() {
  const { c } = useTheme();
  const { gutter } = useLayout();
  const chat = useStore((s) => s.chat);
  const addChat = useStore((s) => s.addChat);
  const [input, setInput] = useState("");
  const [image, setImage] = useState<{ uri: string; b64: string; mime: string } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
  }, [chat.length, thinking]);

  const pick = async (camera: boolean) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setError("Allow photo access to send a picture.");
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.5, base64: true, allowsEditing: false };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = res.assets?.[0];
    if (!res.canceled && a?.base64) setImage({ uri: a.uri, b64: a.base64, mime: a.mimeType ?? "image/jpeg" });
  };

  const send = async (preset?: string) => {
    const text = (preset ?? input).trim();
    if ((!text && !image) || thinking) return;
    setError("");
    const history = useStore
      .getState()
      .chat.slice(-6)
      .map((m) => `${m.role === "user" ? "User" : "Coach"}: ${m.text}`)
      .join("\n");
    const question = text || "What do you see in this photo? Give fitness or nutrition advice.";
    // Data-URL images are too big to keep in saved chat history.
    const keepUri = image && !image.uri.startsWith("data:") ? image.uri : undefined;
    addChat({ role: "user", text: image ? `${question}${keepUri ? "" : " (photo attached)"}` : question, imageUri: keepUri });
    setInput("");
    const img = image;
    setImage(null);
    setThinking(true);
    try {
      const prompt = `${COACH_RULES}\n\n${coachContext()}\n\n${history ? `Recent conversation:\n${history}\n\n` : ""}User: ${question}\nCoach:`;
      const reply = await aiGenerate(prompt, img ? { image: { data: img.b64, mime: img.mime }, maxTokens: 600 } : { maxTokens: 500 });
      addChat({ role: "coach", text: reply.trim() });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The coach couldn't answer. Try again.");
    } finally {
      setThinking(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: SPACE.lg }} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          {chat.length === 0 ? (
            <View style={{ gap: SPACE.md, paddingTop: SPACE.sm }}>
              <Txt variant="lead" tone="muted" style={{ maxWidth: 520 }}>
                Ask about your meals, training or progress. The coach sees a short summary of what you’ve logged, so answers fit you.
              </Txt>
              <View style={{ gap: 8 }}>
                {SUGGESTIONS.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => send(s)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.suggestion, { backgroundColor: c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.98 }] }]}
                  >
                    <Txt tone="primary" style={{ flex: 1 }}>
                      {s}
                    </Txt>
                    <Ionicons name="arrow-up-circle" size={22} color={c.primary} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {chat.map((m) => (
                <Bubble key={m.id} m={m} />
              ))}
              {thinking && (
                <View style={styles.bubbleRow}>
                  <View style={[styles.bubble, { backgroundColor: c.surface, borderColor: c.hairline, borderWidth: 1, flexDirection: "row", gap: 8, alignItems: "center" }]}>
                    <ActivityIndicator size="small" color={c.inkSubtle} />
                    <Txt tone="muted">Thinking</Txt>
                  </View>
                </View>
              )}
            </View>
          )}
          {error ? (
            <Txt variant="caption" tone="danger" style={{ marginTop: SPACE.sm }}>
              {error}
            </Txt>
          ) : null}
        </View>
      </ScrollView>

      <StickyBar>
        <View style={{ flex: 1, gap: 8 }}>
          {image && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Image source={{ uri: image.uri }} style={styles.preview} contentFit="cover" />
              <Txt variant="caption" tone="muted" style={{ flex: 1 }}>
                Photo attached
              </Txt>
              <IconButton icon="close" label="Remove photo" size={28} onPress={() => setImage(null)} />
            </View>
          )}
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <IconButton icon="image-outline" label="Attach a photo" size={40} onPress={() => pick(false)} />
            {Platform.OS !== "web" && <IconButton icon="camera-outline" label="Take a photo" size={40} onPress={() => pick(true)} />}
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask your coach"
              placeholderTextColor={c.inkSubtle}
              multiline
              onKeyPress={(e) => {
                // Enter sends on web; Shift+Enter makes a new line.
                const ne = e.nativeEvent as { key: string; shiftKey?: boolean };
                if (Platform.OS === "web" && ne.key === "Enter" && !ne.shiftKey) {
                  (e as unknown as { preventDefault: () => void }).preventDefault();
                  send();
                }
              }}
              style={[
                TYPE.body,
                styles.input,
                { color: c.ink, backgroundColor: c.surface, borderColor: c.hairline, lineHeight: undefined },
                Platform.OS === "web" && ({ outlineStyle: "none" } as object),
              ]}
            />
            <IconButton icon="arrow-up" label="Send" tone="primary" size={40} onPress={() => send()} />
          </View>
        </View>
      </StickyBar>
    </View>
  );
}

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

  // The chat manages its own scroll + composer, so it sits outside <Screen>'s scroll view.
  const header = (
    <View style={[styles.column, { gap: SPACE.md, marginBottom: SPACE.md }]}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
        <Txt variant="display" style={{ flex: 1 }} accessibilityRole="header">
          Coach
        </Txt>
        {tab === "chat" && chatCount > 0 && <Button label="New chat" variant="plain" onPress={clearChat} />}
      </View>
      {tabs}
    </View>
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

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={{ paddingTop: insets.top + (isWide ? SPACE.xxl : SPACE.lg), paddingHorizontal: gutter }}>{header}</View>
      <Chat />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: "100%", maxWidth: 760, alignSelf: "center" },
  bubbleRow: { flexDirection: "row" },
  bubble: { maxWidth: "86%", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 11, gap: 8 },
  bubbleImg: { width: 220, height: 160, borderRadius: RADIUS.md },
  suggestion: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: 16, paddingVertical: 14 },
  preview: { width: 40, height: 40, borderRadius: RADIUS.sm },
  input: { flex: 1, borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingTop: 9, paddingBottom: 9, minHeight: 40, maxHeight: 120 },
});
