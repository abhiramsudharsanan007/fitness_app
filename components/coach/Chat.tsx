// The coach conversation: suggestions when empty, the messages, and the
// composer. Calls go through lib/api.ts with a short summary from lib/coach.ts.
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { HelpLink, Notice, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { RADIUS, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { coachChat, parseFood } from "@/lib/api";
import { detectIntent } from "@/lib/chat-intent";
import { useWeightUnit } from "@/lib/units";
import { todayKey } from "@/lib/date";
import { mealForNow } from "@/components/food/meal-time";
import { coachContext } from "@/lib/coach";
import { useStore } from "@/lib/store";
import { Bubble, Thinking } from "./Bubble";
import { Attachment, Composer } from "./Composer";

const SUGGESTIONS = [
  "Had 2 idli and sambar for breakfast",
  "How did my last 7 days go?",
  "What should I eat tonight to hit my protein?",
  "Plan a 45-minute upper-body workout",
  "Is my calorie target right for my goal?",
];

/** The centred reading column shared by the chat and the Coach header. */
export const chatColumn = { width: "100%", maxWidth: 760, alignSelf: "center" } as const;

function Suggestions({ onPick }: { onPick: (s: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: SPACE.md, paddingTop: SPACE.sm }}>
      <Txt variant="lead" tone="muted" style={{ maxWidth: 520 }}>
        Ask about your meals, training or progress, or just tell it what you ate, drank or weighed and it offers to log it. The
        coach sees a short summary of what you’ve logged, so answers fit you.
      </Txt>
      <View style={{ gap: 8 }}>
        {SUGGESTIONS.map((s) => (
          <Pressable
            key={s}
            onPress={() => onPick(s)}
            accessibilityRole="button"
            accessibilityLabel={`Ask the coach: ${s}`}
            style={({ pressed }) => [styles.suggestion, { backgroundColor: c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.98 }] }]}
          >
            <Txt tone="primary" style={{ flex: 1 }}>
              {s}
            </Txt>
            <Ionicons name="arrow-up-circle" size={22} color={c.primary} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row" }}>
        <HelpLink topic="coach" label="What the coach can do" />
      </View>
    </View>
  );
}

export function Chat() {
  const { gutter } = useLayout();
  const chat = useStore((s) => s.chat);
  const addChat = useStore((s) => s.addChat);
  const { fmt: fmtWeight } = useWeightUnit();
  const [input, setInput] = useState("");
  const [image, setImage] = useState<Attachment | null>(null);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    // An empty chat starts at the top, so its introduction is read first.
    if (!chat.length && !thinking) return;
    requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
  }, [chat.length, thinking]);

  // "New chat" empties the history; an old error shouldn't linger after it.
  useEffect(() => {
    if (chat.length === 0) setError("");
  }, [chat.length]);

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
      .map((m) => ({ role: m.role === "user" ? ("user" as const) : ("coach" as const), text: m.text }));
    // "Had 2 idli for breakfast", "drank 500 ml water": offer to log it instead of asking the coach.
    const intent = !image ? detectIntent(text) : null;
    if (intent) {
      addChat({ role: "user", text });
      setInput("");
      const date = todayKey();
      if (intent.kind !== "food") {
        const line =
          intent.kind === "water"
            ? `Log ${intent.ml} ml of water for today?`
            : intent.kind === "weight"
              ? `Save a weigh-in of ${fmtWeight(intent.kg)} for today?`
              : intent.kind === "steps"
                ? `Set today’s steps to ${intent.steps.toLocaleString()}?`
                : `Log ${intent.hours} hours as last night’s sleep?`;
        addChat({ role: "coach", text: line, action: { ...intent, status: "pending", date } });
        return;
      }
      setThinking(true);
      try {
        const parsed = await parseFood(intent.text);
        const { name, items, kcal, protein, carbs, fat, fiber } = parsed;
        addChat({
          role: "coach",
          text: items.length > 1 ? "Here’s what I read. Check the items, then log it." : "Here’s my estimate. Log it?",
          action: { kind: "food", meal: intent.meal ?? mealForNow(), name, items, kcal, protein, carbs, fat, fiber, status: "pending", date },
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't read that meal. Try describing it in Eat.");
      } finally {
        setThinking(false);
      }
      return;
    }
    const question = text || "What do you see in this photo?";
    // Data-URL images are too big to keep in saved chat history.
    const keepUri = image && !image.uri.startsWith("data:") ? image.uri : undefined;
    addChat({ role: "user", text: image ? `${question}${keepUri ? "" : " (photo attached)"}` : question, imageUri: keepUri });
    setInput("");
    const img = image;
    setImage(null);
    setThinking(true);
    try {
      const reply = await coachChat({
        message: text,
        history,
        context: coachContext(),
        ...(img ? { image: { data: img.b64, mime: img.mime } } : {}),
      });
      addChat({ role: "coach", text: reply });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The coach couldn't answer. Try again.");
    } finally {
      setThinking(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: SPACE.lg }} keyboardShouldPersistTaps="handled">
        <View style={chatColumn}>
          {chat.length === 0 ? (
            <Suggestions onPick={send} />
          ) : (
            <View style={{ gap: 10 }}>
              {chat.map((m) => (
                <Bubble key={m.id} m={m} />
              ))}
              {thinking && <Thinking />}
            </View>
          )}
          {error ? (
            <View style={{ marginTop: SPACE.sm }}>
              <Notice tone="danger">{error}</Notice>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Composer value={input} onChangeText={setInput} image={image} onRemoveImage={() => setImage(null)} onPick={pick} onSend={() => send()} />
    </View>
  );
}

const styles = StyleSheet.create({
  suggestion: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: 16, paddingVertical: 14 },
});
