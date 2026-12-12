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
import { ChatIntent, detectIntent } from "@/lib/chat-intent";
import { parseLifts } from "@/lib/chat-workout";
import { useWeightUnit } from "@/lib/units";
import { todayKey } from "@/lib/date";
import { mealForNow } from "@/components/food/meal-time";
import { coachContext } from "@/lib/coach";
import { MealType, useStore } from "@/lib/store";
import { Bubble, Thinking } from "./Bubble";
import { Attachment, Composer } from "./Composer";

const SUGGESTIONS = [
  { label: "Log a drink", example: "I drank 500 ml of water", icon: "water-outline" },
  { label: "Log a workout", example: "Bench press 3x10 at 60 kg, squats 3x8 at 80 kg", icon: "barbell-outline" },
  { label: "Review my week", example: "How did my last 7 days go?", icon: "stats-chart-outline" },
  { label: "Find a meal idea", example: "Suggest a dinner I can make in 20 minutes", icon: "restaurant-outline" },
] as const;

/** The centred reading column shared by the chat and the Coach header. */
export const chatColumn = { width: "100%", maxWidth: 760, alignSelf: "center" } as const;

function Suggestions({ onPick }: { onPick: (s: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: SPACE.sm, paddingTop: SPACE.sm }}>
      <Txt variant="tagline">What would you like help with?</Txt>
      <View style={styles.suggestions}>
        {SUGGESTIONS.map((s) => (
          <Pressable
            key={s.label}
            onPress={() => onPick(s.example)}
            accessibilityRole="button"
            accessibilityLabel={s.label}
            accessibilityHint="Adds an example to the message field"
            style={({ pressed }) => [styles.suggestion, { backgroundColor: c.surface, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.98 }] }]}
          >
            <Ionicons name={s.icon} size={21} color={c.primary} aria-hidden />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{s.label}</Txt>
              <Txt variant="caption" tone="muted" numberOfLines={2}>{s.example}</Txt>
            </View>
            <Ionicons name="arrow-forward" size={17} color={c.inkSubtle} aria-hidden />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row" }}>
        <HelpLink topic="coach" label="What the coach can do" />
      </View>
    </View>
  );
}

type SimpleIntent = Extract<ChatIntent, { kind: "water" | "weight" | "steps" | "sleep" }>;

/** The question above a water, weight, steps or sleep log card. */
function offerLine(intent: SimpleIntent, fmtWeight: (kg: number) => string) {
  return intent.kind === "water"
    ? `Log ${intent.ml} ml of water for today?`
    : intent.kind === "weight"
      ? `Save a weigh-in of ${fmtWeight(intent.kg)} for today?`
      : intent.kind === "steps"
        ? `Set today’s steps to ${intent.steps.toLocaleString()}?`
        : `Log ${intent.hours} hours as last night’s sleep?`;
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
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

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
      const earlier = useStore.getState().chat;
      addChat({ role: "user", text });
      setInput("");
      const date = todayKey();
      const offerFood = async (description: string, meal: MealType | null) => {
        setThinking(true);
        try {
          const parsed = await parseFood(description.slice(0, 480));
          if (!alive.current) return;
          const { name, items, kcal, protein, carbs, fat, fiber } = parsed;
          if (!items.length) throw new Error("I couldn't find any food in that. Tell me what you ate, like \"had 2 eggs and toast\".");
          addChat({
            role: "coach",
            text: items.length > 1 ? "Here’s what I read. Check the items, then log it." : "Here’s my estimate. Log it?",
            action: { kind: "food", meal: meal ?? mealForNow(), name, items, kcal, protein, carbs, fat, fiber, status: "pending", date },
          });
        } catch (e) {
          setError(e instanceof Error ? e.message : "Couldn't read that meal. Try describing it in Eat.");
        } finally {
          setThinking(false);
        }
      };

      if (intent.kind === "refer") {
        // "Add it to my tracker": what the coach suggested last, or what the user said before it.
        const lastCoach = [...earlier].reverse().find((m) => m.role === "coach" && !m.action);
        const lastUser = [...earlier].reverse().find((m) => m.role === "user");
        const fromUser = lastUser ? detectIntent(lastUser.text) : null;
        const coachLifts = lastCoach ? parseLifts(lastCoach.text) : [];
        if (fromUser && fromUser.kind !== "refer" && fromUser.kind !== "food" && fromUser.kind !== "workout") {
          addChat({ role: "coach", text: offerLine(fromUser, fmtWeight), action: { ...fromUser, status: "pending", date } });
        } else if (fromUser?.kind === "workout" || coachLifts.length) {
          const lifts = fromUser?.kind === "workout" ? fromUser.lifts : coachLifts;
          const activity = fromUser?.kind === "workout" ? fromUser.activity : null;
          addChat({
            role: "coach",
            text: fromUser?.kind === "workout" ? "Log this workout?" : "Here’s that workout. Log it as done, or start it in Train and tick sets as you go.",
            action: { kind: "workout", lifts, minutes: activity?.minutes ?? null, label: activity?.label ?? null, fromCoach: fromUser?.kind !== "workout", status: "pending", date },
          });
        } else if (fromUser?.kind === "food") {
          await offerFood(fromUser.text, fromUser.meal);
        } else if (lastCoach) {
          await offerFood(lastCoach.text, null);
        } else {
          addChat({
            role: "coach",
            text: "Tell me what to log, for example “had 2 idli for breakfast”, “bench press 3x10 at 60 kg” or “ran 30 min”.",
          });
        }
        return;
      }
      if (intent.kind === "food") return offerFood(intent.text, intent.meal);
      if (intent.kind === "workout") {
        const { lifts, activity } = intent;
        addChat({
          role: "coach",
          text: lifts.length ? `Log ${lifts.length === 1 ? "this exercise" : `these ${lifts.length} exercises`} as today’s workout?` : "Add this to today’s exercise?",
          action: { kind: "workout", lifts, minutes: activity?.minutes ?? null, label: activity?.label ?? null, status: "pending", date },
        });
        return;
      }
      addChat({ role: "coach", text: offerLine(intent, fmtWeight), action: { ...intent, status: "pending", date } });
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
      if (alive.current) addChat({ role: "coach", text: reply });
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
            <Suggestions onPick={(example) => { setInput(example); setError(""); }} />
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
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.xs },
  suggestion: { flexDirection: "row", flexBasis: 260, flexGrow: 1, alignItems: "center", gap: SPACE.sm, borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACE.sm },
});
