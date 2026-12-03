import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getApiBaseUrl } from "../../constants/api";
import { COLORS, FONT, RADIUS, SPACING } from "../../constants/theme";
import { useStore } from "../store";
const COMPOSER_MIN_TOUCH = 48;

// ─── TYPES ────────────────────────────────────────────────────────
interface FoodLog {
  _id: string;
  time: string;
  meal: string;
  description: string;
  parsed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    items: string[];
  };
}

interface ChatMessage {
  id: string;
  role: "user" | "ai";
  text: string;
  log?: FoodLog;
  isLoading?: boolean;
}

// ─── Memoized rows (timeline + chat) ──────────────────────────────

const MacroCircle = memo(function MacroCircle({
  label,
  current,
  target,
  color,
}: {
  label: string;
  current: number;
  target: number;
  color: string;
}) {
  const percent = target > 0 ? Math.min((current / target) * 100, 100) : 0;
  return (
    <View style={styles.macroCircleContainer}>
      <Text style={styles.macroValue} numberOfLines={1} adjustsFontSizeToFit>
        {current}
      </Text>
      <Text style={[styles.macroLabel, { color }]} numberOfLines={2}>
        {label}
      </Text>
      <View style={styles.progressBarBg}>
        <View
          style={[styles.progressBarFill, { width: `${percent}%`, backgroundColor: color }]}
        />
      </View>
    </View>
  );
});

const TimelineEntry = memo(function TimelineEntry({
  log,
  isLast,
}: {
  log: FoodLog;
  isLast: boolean;
}) {
  return (
    <View style={styles.timelineItem}>
      <View style={styles.timelineDot} />
      {!isLast ? <View style={styles.timelineLine} /> : null}
      <View style={styles.timelineCard}>
        <View style={styles.timelineRow}>
          <Text style={styles.timelineMeal} numberOfLines={1}>
            {log.meal.toUpperCase()}
          </Text>
          <Text style={styles.timelineTime}>{log.time}</Text>
        </View>
        <Text style={styles.timelineDesc} selectable>
          {log.description}
        </Text>
        <View style={styles.timelinePillRow}>
          <View style={styles.macroPill}>
            <Text style={styles.macroPillText}>{log.parsed.calories} kcal</Text>
          </View>
          <View style={styles.macroPill}>
            <Text style={styles.macroPillText}>{log.parsed.protein}g P</Text>
          </View>
          <View style={styles.macroPill}>
            <Text style={styles.macroPillText}>{log.parsed.carbs}g C</Text>
          </View>
        </View>
      </View>
    </View>
  );
});

const ChatBubble = memo(function ChatBubble({ msg }: { msg: ChatMessage }) {
  return (
    <View
      style={[
        styles.messageRow,
        msg.role === "user" ? styles.messageRowUser : styles.messageRowAI,
      ]}
    >
      <View
        style={[
          styles.messageBubble,
          msg.role === "user" ? styles.bubbleUser : styles.bubbleAI,
        ]}
      >
        {msg.isLoading ? (
          <ActivityIndicator color={COLORS.amber} size="small" />
        ) : (
          <Text
            style={[
              styles.messageText,
              msg.role === "user" ? styles.textUser : styles.textAI,
            ]}
            selectable
          >
            {msg.text}
          </Text>
        )}
      </View>
    </View>
  );
});

export default function FoodLogScreen() {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const token = useStore((s) => s.token);
  const setCalories = useStore((s) => s.setCalories);
  const setProtein = useStore((s) => s.setProtein);
  const aiTargets = useStore((s) => s.aiTargets);
  const logToday = useStore((s) => s.logToday);

  const [dailyData, setDailyData] = useState({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });
  const [timelineLogs, setTimelineLogs] = useState<FoodLog[]>([]);

  const tabClearance = useMemo(
    () => insets.bottom + (Platform.OS === "ios" ? 28 : 20) + 58 + 12,
    [insets.bottom],
  );
  /** Breathing room below last message; tab bar clears via composer `paddingBottom`. */
  const scrollBottomPad = SPACING.xxl;

  const fetchSummary = useCallback(async () => {
    if (!token) return;
    try {
      const dateStr = new Date().toISOString().split("T")[0];
      const res = await fetch(`${getApiBaseUrl()}/api/food/summary/${dateStr}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.summary) {
        setDailyData(data.summary);
        setCalories(data.summary.calories);
        setProtein(data.summary.protein);
        logToday({
          calories: data.summary.calories,
          protein: data.summary.protein,
        });
      }
      if (data.logs) {
        setTimelineLogs(data.logs);
      }
    } catch (err) {
      console.log("Error fetching summary:", err);
    }
  }, [token, setCalories, setProtein, logToday]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchSummary();
    setRefreshing(false);
  }, [fetchSummary]);

  const scrollToEndSoon = useCallback(() => {
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  const handleSend = useCallback(async () => {
    if (!inputText.trim() || !token) return;

    const userText = inputText.trim();
    setInputText("");
    Keyboard.dismiss();

    const newMsgId = Date.now().toString();
    setMessages((prev) => [
      ...prev,
      { id: newMsgId, role: "user", text: userText },
      { id: `ai-${newMsgId}`, role: "ai", text: "", isLoading: true },
    ]);

    scrollToEndSoon();

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/food/log`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ description: userText }),
      });

      const data = await res.json();

      if (data.success) {
        const { log, summary } = data;
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === `ai-${newMsgId}`
              ? {
                  ...msg,
                  isLoading: false,
                  text: `I've logged ${log.parsed.calories} kcal for your ${log.meal}.`,
                  log,
                }
              : msg,
          ),
        );

        setDailyData(summary);
        setCalories(summary.calories);
        setProtein(summary.protein);
        logToday({ calories: summary.calories, protein: summary.protein });

        setTimelineLogs((prev) => [...prev, log].sort((a, b) => a.time.localeCompare(b.time)));
      } else {
        throw new Error(data.error);
      }
    } catch {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === `ai-${newMsgId}`
            ? {
                ...msg,
                isLoading: false,
                text: "Sorry, I couldn't log that. Please try again.",
              }
            : msg,
        ),
      );
    } finally {
      scrollToEndSoon();
    }
  }, [
    inputText,
    token,
    setCalories,
    setProtein,
    logToday,
    scrollToEndSoon,
  ]);

  const targetKcal = aiTargets?.kcal || 2500;
  const targetPro = aiTargets?.protein || 150;
  const targetCarbs = 250;
  const targetFat = 70;

  const keyboardVerticalOffset = Platform.OS === "ios" ? insets.top + 8 : 0;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={keyboardVerticalOffset}
    >
      <StatusBar barStyle="light-content" />
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <Text style={styles.headerSubtitle}>NUTRITION</Text>
        <Text style={styles.headerTitle}>Food Log</Text>
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottomPad }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.amber}
            colors={[COLORS.amber]}
            progressBackgroundColor={COLORS.surface}
          />
        }
      >
        <View style={styles.summaryCard}>
          <Text style={styles.summaryHeader}>{`Today's Macros`}</Text>
          <View style={styles.macroRow}>
            <MacroCircle
              label="CAL"
              current={dailyData.calories}
              target={targetKcal}
              color={COLORS.amber}
            />
            <MacroCircle
              label="PROTEIN"
              current={dailyData.protein}
              target={targetPro}
              color={COLORS.primary}
            />
            <MacroCircle
              label="CARBS"
              current={dailyData.carbs}
              target={targetCarbs}
              color={COLORS.accent}
            />
            <MacroCircle label="FAT" current={dailyData.fat} target={targetFat} color={COLORS.rose} />
          </View>
        </View>

        {timelineLogs.length > 0 ? (
          <View style={styles.timelineContainer}>
            <Text style={styles.timelineTitle}>Timeline</Text>
            {timelineLogs.map((log, index) => (
              <TimelineEntry
                key={log._id || `log-${index}`}
                log={log}
                isLast={index === timelineLogs.length - 1}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.chatContainer}>
          {messages.length === 0 ? (
            <View style={styles.emptyHint}>
              <Text style={styles.emptyHintTitle}>Log a meal</Text>
              <Text style={styles.emptyHintBody}>
                {`Describe what you ate in plain language. We'll estimate calories and macros.`}
              </Text>
            </View>
          ) : null}
          {messages.map((msg) => (
            <ChatBubble key={msg.id} msg={msg} />
          ))}
        </View>
      </ScrollView>

      <View style={[styles.inputContainer, { paddingBottom: tabClearance }]}>
        <TextInput
          style={styles.textInput}
          placeholder="e.g. oatmeal with berries and coffee"
          placeholderTextColor={COLORS.subtext}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={handleSend}
          returnKeyType="send"
          blurOnSubmit={false}
          multiline
          maxLength={500}
          textAlignVertical="center"
        />
        <Pressable
          style={({ pressed }) => [
            styles.sendButton,
            (!inputText.trim() || !token) && styles.sendButtonDisabled,
            pressed && inputText.trim() && token ? styles.sendButtonPressed : null,
          ]}
          onPress={handleSend}
          disabled={!inputText.trim() || !token}
          accessibilityRole="button"
          accessibilityLabel="Send meal description"
          hitSlop={8}
          android_ripple={{ color: COLORS.amber + "44" }}
        >
          <Ionicons name="arrow-up" size={22} color={COLORS.bg} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  headerSubtitle: {
    color: COLORS.amber,
    fontSize: FONT.xs,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 4,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: FONT.xl,
    fontWeight: "800",
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  summaryCard: {
    marginHorizontal: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.lg,
  },
  summaryHeader: {
    color: COLORS.text,
    fontSize: FONT.md,
    fontWeight: "700",
    marginBottom: SPACING.md,
  },
  macroRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4,
  },
  macroCircleContainer: {
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  macroValue: {
    color: COLORS.text,
    fontSize: FONT.sm,
    fontWeight: "800",
    maxWidth: "100%",
  },
  macroLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginTop: 2,
    marginBottom: 6,
    textAlign: "center",
  },
  progressBarBg: {
    width: "100%",
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  timelineContainer: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  timelineTitle: {
    color: COLORS.subtext,
    fontSize: FONT.sm,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: SPACING.md,
  },
  timelineItem: {
    flexDirection: "row",
    marginBottom: SPACING.sm,
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.amber,
    marginTop: 6,
    zIndex: 2,
  },
  timelineLine: {
    position: "absolute",
    left: 5,
    top: 18,
    bottom: -16,
    width: 2,
    backgroundColor: COLORS.border,
    zIndex: 1,
  },
  timelineCard: {
    flex: 1,
    marginLeft: SPACING.md,
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  timelineRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 4,
    gap: SPACING.sm,
  },
  timelineMeal: {
    color: COLORS.amber,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    flex: 1,
  },
  timelineTime: {
    color: COLORS.subtext,
    fontSize: 10,
  },
  timelineDesc: {
    color: COLORS.text,
    fontSize: FONT.md,
    marginBottom: 8,
    lineHeight: 22,
  },
  timelinePillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  macroPill: {
    backgroundColor: COLORS.card,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  macroPillText: {
    color: COLORS.subtext,
    fontSize: 10,
    fontWeight: "700",
  },
  chatContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  emptyHint: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  emptyHintTitle: {
    color: COLORS.text,
    fontSize: FONT.md,
    fontWeight: "800",
    marginBottom: SPACING.xs,
  },
  emptyHintBody: {
    color: COLORS.subtext,
    fontSize: FONT.sm,
    lineHeight: 20,
  },
  messageRow: {
    flexDirection: "row",
    marginBottom: SPACING.sm,
  },
  messageRowUser: {
    justifyContent: "flex-end",
  },
  messageRowAI: {
    justifyContent: "flex-start",
  },
  messageBubble: {
    maxWidth: "85%",
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.lg,
  },
  bubbleUser: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomRightRadius: 6,
  },
  bubbleAI: {
    backgroundColor: COLORS.amber + "15",
    borderWidth: 1,
    borderColor: COLORS.amber + "30",
    borderBottomLeftRadius: 6,
  },
  messageText: {
    fontSize: FONT.md,
    lineHeight: 22,
  },
  textUser: {
    color: COLORS.text,
  },
  textAI: {
    color: COLORS.text,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: SPACING.sm,
  },
  textInput: {
    flex: 1,
    minHeight: COMPOSER_MIN_TOUCH,
    maxHeight: 120,
    backgroundColor: COLORS.bg,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: Platform.OS === "ios" ? 12 : 10,
    fontSize: FONT.md,
    lineHeight: 22,
  },
  sendButton: {
    width: COMPOSER_MIN_TOUCH,
    height: COMPOSER_MIN_TOUCH,
    borderRadius: COMPOSER_MIN_TOUCH / 2,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
  sendButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
