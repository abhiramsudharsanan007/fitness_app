import * as ImagePicker from "expo-image-picker";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { aiGenerate, getExercisesByMuscle, searchExercises } from "../../lib/api";
import { COLORS, FONT, RADIUS, SHADOW, SPACING } from "../../constants/theme";
import { useStore } from "../store";

// ──────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────
interface Insight {
  status: string;
  summary: string;
  action: string;
  nutrition: string;
  recovery: string;
  score: number; // 0-100
}

interface ChatMessage {
  role: "user" | "ai";
  text: string;
  ts: number;
  imageUri?: string; // local URI for display
  imageB64?: string; // base64 for Gemini Vision
}

// ──────────────────────────────────────────────
//  Sub-components
// ──────────────────────────────────────────────

const ScoreRing = ({ score }: { score: number }) => {
  const color =
    score >= 80 ? COLORS.accent : score >= 50 ? COLORS.primary : COLORS.rose;

  return (
    <View style={ring.wrap}>
      <View style={[ring.outer, { borderColor: color + "30" }]}>
        <View style={[ring.inner, { borderColor: color }]}>
          <Text style={[ring.score, { color }]}>{score}</Text>
          <Text style={ring.label}>SCORE</Text>
        </View>
      </View>
    </View>
  );
};

const ring = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center" },
  outer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
  },
  score: { fontSize: 26, fontWeight: FONT.black, lineHeight: 30 },
  label: {
    color: COLORS.subtext,
    fontSize: 8,
    fontWeight: FONT.black,
    letterSpacing: 1.5,
  },
});

const InsightCard = ({
  icon,
  label,
  text,
  accent,
}: {
  icon: string;
  label: string;
  text: string;
  accent: string;
}) => (
  <View style={[ic.wrap, { borderLeftColor: accent }]}>
    <View style={ic.top}>
      <Text style={ic.icon}>{icon}</Text>
      <Text style={[ic.label, { color: accent }]}>{label}</Text>
    </View>
    <Text style={ic.text}>{text}</Text>
  </View>
);

const ic = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderLeftWidth: 3,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  icon: { fontSize: 14 },
  label: { fontSize: FONT.xs, fontWeight: FONT.black, letterSpacing: 1 },
  text: {
    color: COLORS.text,
    fontSize: FONT.sm,
    lineHeight: 20,
    fontWeight: FONT.medium,
  },
});

const ChatBubble = ({ msg }: { msg: ChatMessage }) => {
  const isUser = msg.role === "user";
  return (
    <View style={[chat.row, isUser && chat.rowUser]}>
      {!isUser && (
        <View style={chat.avatar}>
          <Text style={chat.avatarText}>AI</Text>
        </View>
      )}
      <View style={{ maxWidth: "78%", gap: 6 }}>
        {/* Image preview if message has image */}
        {msg.imageUri && (
          <Image
            source={{ uri: msg.imageUri }}
            style={[
              chat.imgPreview,
              isUser ? { alignSelf: "flex-end" } : { alignSelf: "flex-start" },
            ]}
            resizeMode="cover"
          />
        )}
        {/* Text bubble */}
        {msg.text ? (
          <View style={[chat.bubble, isUser ? chat.bubbleUser : chat.bubbleAI]}>
            <Text style={[chat.text, isUser && chat.textUser]}>{msg.text}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
};

const chat = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: SPACING.sm,
  },
  rowUser: { justifyContent: "flex-end" },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.violetDim,
    borderWidth: 1,
    borderColor: COLORS.violet + "50",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: COLORS.violet, fontSize: 9, fontWeight: FONT.black },
  bubble: {
    maxWidth: "78%",
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  bubbleAI: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: COLORS.primary + "40",
    borderBottomRightRadius: 4,
  },
  text: { color: COLORS.text, fontSize: FONT.sm, lineHeight: 20 },
  textUser: { color: COLORS.text },
  imgPreview: {
    width: 200,
    height: 150,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
  },
});

// ──────────────────────────────────────────────
//  Main Screen
// ──────────────────────────────────────────────

type Tab = "overview" | "chat" | "exercises";

export default function Coach() {
  const volume = useStore((s: any) => s.totalVolume);
  const profile = useStore((s: any) => s.profile);
  const dailyLog = useStore((s: any) => s.dailyLog);

  const [loading, setLoading] = useState(false);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "ai",
      text: "Hey! I'm your AI fitness coach. Ask me anything about training, nutrition, or recovery. 💪",
      ts: Date.now(),
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // Exercise search state
  const [exQuery, setExQuery] = useState("");
  const [exMuscle, setExMuscle] = useState("chest");
  const [exResults, setExResults] = useState<any[]>([]);
  const [exLoading, setExLoading] = useState(false);
  const [exError, setExError] = useState("");

  // Compute locally
  const w = profile?.weight ?? 82;
  const h = profile?.height ?? 187;
  const age = profile?.age ?? 25;
  const activity = profile?.activityLevel ?? 1.55;
  const tdee = Math.round((10 * w + 6.25 * h - 5 * age + 5) * activity);

  const logs = Array.isArray(dailyLog) ? dailyLog.slice(-7) : [];
  const weekVol = logs.reduce((a: number, l: any) => a + (l.volume ?? 0), 0);
  const workoutDays = logs.filter((l: any) => (l.volume ?? 0) > 0).length;

  // ── Image state for Vision ─────────────────
  const [pendingImage, setPendingImage] = useState<{
    uri: string;
    b64: string;
  } | null>(null);

  // ── Gemini Vision helper ───────────────────
  const geminiVision = (prompt: string, b64: string): Promise<string> =>
    aiGenerate(prompt, { image: { data: b64 }, maxTokens: 600 });

  // ── Pick image from gallery ────────────────
  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo access to analyse images.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPendingImage({ uri: asset.uri, b64: asset.base64 ?? "" });
    }
  };

  // ── Take photo with camera ─────────────────
  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow camera access to take photos.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPendingImage({ uri: asset.uri, b64: asset.base64 ?? "" });
    }
  };

  // ── Local exercise fallback data ───────────
  const LOCAL_EXERCISES: Record<string, any[]> = {
    chest: [
      {
        id: "l1",
        name: "Bench Press",
        target: "pectorals",
        equipment: "barbell",
        bodyPart: "chest",
        secondaryMuscles: ["triceps", "delts"],
        instructions: [
          "Lie flat on bench, grip bar slightly wider than shoulders",
          "Lower bar to chest, press up explosively",
        ],
      },
      {
        id: "l2",
        name: "Push Up",
        target: "pectorals",
        equipment: "body weight",
        bodyPart: "chest",
        secondaryMuscles: ["triceps", "delts"],
        instructions: [
          "Start in plank position",
          "Lower chest to floor, push back up",
        ],
      },
      {
        id: "l3",
        name: "Incline Dumbbell Press",
        target: "pectorals",
        equipment: "dumbbell",
        bodyPart: "chest",
        secondaryMuscles: ["triceps"],
        instructions: [
          "Set bench to 30-45°, press dumbbells from chest upward",
        ],
      },
      {
        id: "l4",
        name: "Cable Fly",
        target: "pectorals",
        equipment: "cable",
        bodyPart: "chest",
        secondaryMuscles: ["delts"],
        instructions: [
          "Stand between cables, bring handles together in arc motion",
        ],
      },
    ],
    back: [
      {
        id: "l5",
        name: "Deadlift",
        target: "spine",
        equipment: "barbell",
        bodyPart: "back",
        secondaryMuscles: ["glutes", "hamstrings"],
        instructions: [
          "Hinge at hips, grip bar, drive through floor to stand tall",
        ],
      },
      {
        id: "l6",
        name: "Pull Up",
        target: "lats",
        equipment: "body weight",
        bodyPart: "back",
        secondaryMuscles: ["biceps"],
        instructions: ["Hang from bar, pull chest to bar, lower controlled"],
      },
      {
        id: "l7",
        name: "Barbell Row",
        target: "lats",
        equipment: "barbell",
        bodyPart: "back",
        secondaryMuscles: ["biceps", "rhomboids"],
        instructions: [
          "Hinge forward, pull bar to lower chest, squeeze shoulder blades",
        ],
      },
      {
        id: "l8",
        name: "Lat Pulldown",
        target: "lats",
        equipment: "cable",
        bodyPart: "back",
        secondaryMuscles: ["biceps"],
        instructions: ["Pull bar to upper chest, control the return"],
      },
    ],
    shoulders: [
      {
        id: "l9",
        name: "Overhead Press",
        target: "delts",
        equipment: "barbell",
        bodyPart: "shoulders",
        secondaryMuscles: ["triceps"],
        instructions: ["Press bar overhead from shoulders, lock out at top"],
      },
      {
        id: "l10",
        name: "Lateral Raise",
        target: "delts",
        equipment: "dumbbell",
        bodyPart: "shoulders",
        secondaryMuscles: [],
        instructions: [
          "Raise dumbbells to shoulder height with slight elbow bend",
        ],
      },
      {
        id: "l11",
        name: "Face Pull",
        target: "delts",
        equipment: "cable",
        bodyPart: "shoulders",
        secondaryMuscles: ["rhomboids"],
        instructions: ["Pull rope to face level, elbows high and wide"],
      },
    ],
    "upper arms": [
      {
        id: "l12",
        name: "Barbell Curl",
        target: "biceps",
        equipment: "barbell",
        bodyPart: "upper arms",
        secondaryMuscles: ["forearms"],
        instructions: ["Curl bar from hips to shoulders, squeeze at top"],
      },
      {
        id: "l13",
        name: "Tricep Dip",
        target: "triceps",
        equipment: "body weight",
        bodyPart: "upper arms",
        secondaryMuscles: ["chest"],
        instructions: ["Lower body between bars until elbows at 90°, press up"],
      },
      {
        id: "l14",
        name: "Hammer Curl",
        target: "biceps",
        equipment: "dumbbell",
        bodyPart: "upper arms",
        secondaryMuscles: ["forearms"],
        instructions: ["Curl with neutral grip, keep elbows fixed at sides"],
      },
    ],
    "upper legs": [
      {
        id: "l15",
        name: "Squat",
        target: "quads",
        equipment: "barbell",
        bodyPart: "upper legs",
        secondaryMuscles: ["glutes", "hamstrings"],
        instructions: ["Bar on traps, squat until thighs parallel, drive up"],
      },
      {
        id: "l16",
        name: "Romanian Deadlift",
        target: "hamstrings",
        equipment: "barbell",
        bodyPart: "upper legs",
        secondaryMuscles: ["glutes"],
        instructions: [
          "Hinge at hips keeping bar close, feel hamstring stretch",
        ],
      },
      {
        id: "l17",
        name: "Leg Press",
        target: "quads",
        equipment: "machine",
        bodyPart: "upper legs",
        secondaryMuscles: ["glutes"],
        instructions: ["Press platform away, don't lock knees at top"],
      },
      {
        id: "l18",
        name: "Hip Thrust",
        target: "glutes",
        equipment: "barbell",
        bodyPart: "upper legs",
        secondaryMuscles: ["hamstrings"],
        instructions: ["Drive hips up with bar on lap, squeeze glutes at top"],
      },
    ],
    "lower legs": [
      {
        id: "l19",
        name: "Calf Raise",
        target: "calves",
        equipment: "machine",
        bodyPart: "lower legs",
        secondaryMuscles: [],
        instructions: ["Rise on toes, hold at top, lower slowly"],
      },
    ],
    "lower arms": [
      {
        id: "l20",
        name: "Wrist Curl",
        target: "forearms",
        equipment: "dumbbell",
        bodyPart: "lower arms",
        secondaryMuscles: [],
        instructions: ["Curl wrist upward from bench edge, control the return"],
      },
    ],
    waist: [
      {
        id: "l21",
        name: "Plank",
        target: "abs",
        equipment: "body weight",
        bodyPart: "waist",
        secondaryMuscles: ["glutes"],
        instructions: ["Hold straight body position on forearms, brace core"],
      },
      {
        id: "l22",
        name: "Crunch",
        target: "abs",
        equipment: "body weight",
        bodyPart: "waist",
        secondaryMuscles: [],
        instructions: ["Curl shoulders off floor, squeeze abs at top"],
      },
      {
        id: "l23",
        name: "Hanging Leg Raise",
        target: "abs",
        equipment: "body weight",
        bodyPart: "waist",
        secondaryMuscles: ["hip flexors"],
        instructions: ["Hang from bar, raise straight legs to parallel"],
      },
    ],
    cardio: [
      {
        id: "l24",
        name: "Treadmill Run",
        target: "cardiovascular",
        equipment: "cardio",
        bodyPart: "cardio",
        secondaryMuscles: [],
        instructions: [
          "Maintain steady pace, land midfoot, keep upright posture",
        ],
      },
      {
        id: "l25",
        name: "Rowing Machine",
        target: "cardiovascular",
        equipment: "cardio",
        bodyPart: "cardio",
        secondaryMuscles: ["back", "arms"],
        instructions: ["Drive with legs first, then pull handle to chest"],
      },
      {
        id: "l26",
        name: "Jump Rope",
        target: "cardiovascular",
        equipment: "body weight",
        bodyPart: "cardio",
        secondaryMuscles: ["calves"],
        instructions: [
          "Keep elbows close, rotate wrists, land on balls of feet",
        ],
      },
    ],
  };

  // ── Exercise Search — local first, API in background ──
  const searchEx = async (query?: string, muscleOverride?: string) => {
    const activeMuscle = muscleOverride ?? exMuscle;
    setExLoading(false);
    setExError("");

    // Map API muscle name to local category key
    const localKey =
      activeMuscle === "pectorals"
        ? "chest"
        : activeMuscle === "lats"
          ? "back"
          : activeMuscle === "delts"
            ? "shoulders"
            : activeMuscle === "biceps" || activeMuscle === "triceps"
              ? "upper arms"
              : activeMuscle === "abs"
                ? "waist"
                : activeMuscle === "quads" ||
                    activeMuscle === "hamstrings" ||
                    activeMuscle === "glutes"
                  ? "upper legs"
                  : activeMuscle === "calves"
                    ? "lower legs"
                    : activeMuscle === "cardiovascular system"
                      ? "cardio"
                      : "chest";

    // Show local data immediately
    const localData = query
      ? Object.values(LOCAL_EXERCISES)
          .flat()
          .filter(
            (ex: any) =>
              ex.name.toLowerCase().includes(query.toLowerCase()) ||
              ex.target.toLowerCase().includes(query.toLowerCase()),
          )
      : (LOCAL_EXERCISES[localKey] ?? []);
    setExResults(localData);

    // Try API in background
    try {
      setExLoading(true);
      const results = query
        ? await searchExercises(query)
        : await getExercisesByMuscle(activeMuscle);
      if (Array.isArray(results) && results.length > 0) {
        setExResults(results);
        setExError("");
      }
    } catch {
      setExError(
        "Live exercise data unavailable — showing offline list.",
      );
    } finally {
      setExLoading(false);
    }
  };

  // Streak — compute from stable primitive (length + serialized volumes)
  const volSummary = logs.map((l: any) => l.volume ?? 0).join(",");
  const streak = React.useMemo(() => {
    const reversed = [...logs].reverse();
    let count = 0;
    for (const day of reversed) {
      if ((day.volume ?? 0) > 0 || (day.steps ?? 0) > 3000) count++;
      else break;
    }
    return count;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volSummary]);

  // ── Shared Gemini fetch helper ─────────────────
  const gemini = (prompt: string): Promise<string> =>
    aiGenerate(prompt, { maxTokens: 512 });

  // ── Analyze Progress ──────────────────────────
  const analyzeProgress = async () => {
    setLoading(true);
    try {
      const prompt = `Fitness coach AI. Return ONLY valid JSON, no extra text.

Data: ${profile.name}, ${profile.weight}kg→${profile.goalWeight}kg goal, TDEE ${tdee}kcal, volume today ${volume}kg, weekly ${weekVol}kg/${workoutDays} sessions, streak ${streak}d.

JSON format (keep all values SHORT - max 15 words each):
{"status":"ONE_WORD","summary":"2 short sentences","action":"one instruction","nutrition":"one tip","recovery":"one tip","score":0-100}`;

      let raw = await gemini(prompt);
      // Strip markdown fences
      raw = raw.replace(/```json|```/g, "").trim();
      // Extract just the JSON object in case of extra text
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start !== -1 && end !== -1) raw = raw.slice(start, end + 1);
      const parsed: Insight = JSON.parse(raw);
      setInsight(parsed);
    } catch (e: any) {
      setInsight({
        status: "ERROR",
        summary: `AI error: ${e?.message ?? "Unknown error"}. Check your API key.`,
        action: "Try again in a moment.",
        nutrition: "—",
        recovery: "—",
        score: 0,
      });
    }
    setLoading(false);
  };

  // ── Chat ──────────────────────────────────────
  const sendChat = async () => {
    const text = chatInput.trim();
    if ((!text && !pendingImage) || chatLoading) return;

    const userMsg: ChatMessage = {
      role: "user",
      text: text || (pendingImage ? "📷 Analysing this image..." : ""),
      ts: Date.now(),
      imageUri: pendingImage?.uri,
      imageB64: pendingImage?.b64,
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    const imgSnapshot = pendingImage;
    setPendingImage(null);
    setChatLoading(true);

    try {
      const context = `You are a knowledgeable, motivating fitness coach AI named Coach.
Athlete: ${profile.name}, ${profile.weight}kg → goal ${profile.goalWeight}kg, TDEE ${tdee} kcal.
Today's volume: ${volume}kg. Streak: ${streak} days.
Be specific, helpful and encouraging. Keep responses concise (2-4 sentences) unless detail is needed.`;

      // Build conversation history (last 10 messages)
      const history = messages
        .slice(-10)
        .filter((m) => !m.imageB64) // skip image messages from history (too large)
        .map((m) => `${m.role === "user" ? "User" : "Coach"}: ${m.text}`)
        .join("\n");

      let aiText: string;

      if (imgSnapshot?.b64) {
        // Vision analysis
        const visionPrompt = `${context}

${history ? `Previous conversation:\n${history}\n` : ""}
The user sent an image${text ? ` with message: "${text}"` : ""}.
Analyse this image as a fitness coach. If it's:
- A meal/food: estimate calories, macros, and give nutrition advice
- A body photo: give encouraging feedback and body composition tips  
- Exercise form: analyse the form and suggest improvements
- Anything else fitness related: give relevant coaching advice
Be specific and helpful.`;
        aiText = await geminiVision(visionPrompt, imgSnapshot.b64);
      } else {
        // Text chat with full history
        const fullPrompt = `${context}

${history ? `Conversation so far:\n${history}\n` : ""}User: ${text}
Coach:`;
        aiText = await gemini(fullPrompt);
      }

      setMessages((prev) => [
        ...prev,
        { role: "ai", text: aiText.trim(), ts: Date.now() },
      ]);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: `Sorry, I had trouble responding. ${e?.message ?? "Check your API key."}`,
          ts: Date.now(),
        },
      ]);
    }
    setChatLoading(false);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const suggestedQuestions = [
    "Am I eating enough protein?",
    "What should I train today?",
    "How's my weekly volume?",
    "Suggest a deload week?",
  ];

  return (
    <SafeAreaView style={s.container}>
      <StatusBar barStyle="light-content" />

      {/* ── Header ── */}
      <View style={s.header}>
        <View>
          <Text style={s.headerSub}>© abhru007</Text>
          <Text style={s.headerTitle}>AI Coach</Text>
        </View>
        <View style={s.aiBadge}>
          <View style={s.aiDot} />
          <Text style={s.aiLabel}>LIVE</Text>
        </View>
      </View>

      {/* ── Tabs ── */}
      <View style={s.tabRow}>
        {(
          [
            { key: "overview", label: "📊 Analysis" },
            { key: "exercises", label: "🏋️ Exercises" },
            { key: "chat", label: "💬 Chat" },
          ] as { key: Tab; label: string }[]
        ).map((t) => (
          <TouchableOpacity
            key={t.key}
            onPress={() => setTab(t.key)}
            style={[s.tab, tab === t.key && s.tabActive]}
          >
            <Text style={[s.tabText, tab === t.key && s.tabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Overview Tab ── */}
      {tab === "overview" && (
        <ScrollView
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Stats bar */}
          <View style={s.statsBar}>
            <View style={s.statItem}>
              <Text style={[s.statVal, { color: COLORS.primary }]}>
                {volume > 0 ? `${volume}kg` : "—"}
              </Text>
              <Text style={s.statKey}>TODAY VOL</Text>
            </View>
            <View style={s.statDivider} />
            <View style={s.statItem}>
              <Text style={[s.statVal, { color: COLORS.accent }]}>
                {workoutDays}/7
              </Text>
              <Text style={s.statKey}>SESSIONS</Text>
            </View>
            <View style={s.statDivider} />
            <View style={s.statItem}>
              <Text style={[s.statVal, { color: COLORS.amber }]}>{tdee}</Text>
              <Text style={s.statKey}>TDEE</Text>
            </View>
            <View style={s.statDivider} />
            <View style={s.statItem}>
              <Text style={[s.statVal, { color: COLORS.rose }]}>
                {streak}🔥
              </Text>
              <Text style={s.statKey}>STREAK</Text>
            </View>
          </View>

          {/* Insight Block */}
          {loading ? (
            <View style={s.loadingWrap}>
              <ActivityIndicator color={COLORS.violet} size="large" />
              <Text style={s.loadingText}>Analyzing your performance…</Text>
            </View>
          ) : insight ? (
            <View>
              {/* Score + Status */}
              <View style={s.scoreCard}>
                <ScoreRing score={insight.score} />
                <View style={s.scoreRight}>
                  <Text style={s.insightStatus}>{insight.status}</Text>
                  <Text style={s.insightSummary}>{insight.summary}</Text>
                </View>
              </View>

              <InsightCard
                icon="⚡"
                label="TODAY'S ACTION"
                text={insight.action}
                accent={COLORS.primary}
              />
              <InsightCard
                icon="🥗"
                label="NUTRITION"
                text={insight.nutrition}
                accent={COLORS.accent}
              />
              <InsightCard
                icon="💤"
                label="RECOVERY"
                text={insight.recovery}
                accent={COLORS.violet}
              />
            </View>
          ) : (
            <View style={s.emptyWrap}>
              <Text style={s.emptyIcon}>🤖</Text>
              <Text style={s.emptyTitle}>Ready to Analyze</Text>
              <Text style={s.emptySub}>
                {`Tap "Analyze Progress" to get personalized AI insights based on your training data.`}
              </Text>
            </View>
          )}

          {/* CTA */}
          <TouchableOpacity
            style={[s.analyzeBtn, loading && s.analyzeBtnLoading]}
            onPress={analyzeProgress}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={s.analyzeBtnIcon}>✦</Text>
                <Text style={s.analyzeBtnText}>
                  {insight ? "Re-Analyze" : "Analyze Progress"}
                </Text>
              </>
            )}
          </TouchableOpacity>
          <View style={{ height: SPACING.xxl }} />
        </ScrollView>
      )}

      {/* ── Chat Tab ── */}
      {tab === "chat" && (
        <View style={s.chatContainer}>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={s.chatScroll}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: true })
            }
          >
            {messages.map((m, i) => (
              <ChatBubble key={i} msg={m} />
            ))}
            {chatLoading && (
              <View style={chat.row}>
                <View style={chat.avatar}>
                  <Text style={chat.avatarText}>AI</Text>
                </View>
                <View style={[chat.bubble, chat.bubbleAI]}>
                  <ActivityIndicator color={COLORS.violet} size="small" />
                </View>
              </View>
            )}
          </ScrollView>

          {/* Suggested questions */}
          {messages.length <= 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={s.suggestWrap}
              contentContainerStyle={{ gap: 8, paddingHorizontal: SPACING.lg }}
            >
              {suggestedQuestions.map((q, i) => (
                <TouchableOpacity
                  key={i}
                  style={s.suggestChip}
                  onPress={async () => {
                    // Auto-send immediately without needing to tap send
                    const userMsg: ChatMessage = {
                      role: "user",
                      text: q,
                      ts: Date.now(),
                    };
                    setMessages((prev) => [...prev, userMsg]);
                    setChatInput("");
                    setChatLoading(true);
                    try {
                      const context = `You are a knowledgeable, motivating fitness coach AI.
Athlete: ${profile.name}, ${profile.weight}kg → goal ${profile.goalWeight}kg, TDEE ${tdee} kcal.
Today's volume: ${volume}kg. Streak: ${streak} days.
Answer concisely. Max 3 sentences unless a list is needed.`;
                      const aiText = await gemini(
                        `${context}\nUser: ${q}\nCoach:`,
                      );
                      setMessages((prev) => [
                        ...prev,
                        { role: "ai", text: aiText.trim(), ts: Date.now() },
                      ]);
                    } catch (e: any) {
                      setMessages((prev) => [
                        ...prev,
                        {
                          role: "ai",
                          text: `Error: ${e?.message ?? "Check API key"}`,
                          ts: Date.now(),
                        },
                      ]);
                    }
                    setChatLoading(false);
                    setTimeout(
                      () => scrollRef.current?.scrollToEnd({ animated: true }),
                      100,
                    );
                  }}
                >
                  <Text style={s.suggestText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {/* Pending image preview */}
          {pendingImage && (
            <View style={s.pendingImgWrap}>
              <Image
                source={{ uri: pendingImage.uri }}
                style={s.pendingImg}
                resizeMode="cover"
              />
              <TouchableOpacity
                style={s.pendingImgRemove}
                onPress={() => setPendingImage(null)}
              >
                <Text style={s.pendingImgRemoveTxt}>✕</Text>
              </TouchableOpacity>
              <Text style={s.pendingImgLabel}>📷 Ready to analyse</Text>
            </View>
          )}

          {/* Input bar */}
          <View style={s.inputBar}>
            {/* Camera button */}
            <TouchableOpacity style={s.imgBtn} onPress={takePhoto}>
              <Text style={s.imgBtnTxt}>📷</Text>
            </TouchableOpacity>
            {/* Gallery button */}
            <TouchableOpacity style={s.imgBtn} onPress={pickImage}>
              <Text style={s.imgBtnTxt}>🖼️</Text>
            </TouchableOpacity>
            <TextInput
              value={chatInput}
              onChangeText={setChatInput}
              placeholder={
                pendingImage
                  ? "Add a message or send image..."
                  : "Ask your coach…"
              }
              placeholderTextColor={COLORS.subtext}
              style={[s.chatInput, { outlineStyle: "none" } as any]}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[
                s.sendBtn,
                ((!chatInput.trim() && !pendingImage) || chatLoading) &&
                  s.sendBtnDisabled,
              ]}
              onPress={sendChat}
              disabled={(!chatInput.trim() && !pendingImage) || chatLoading}
            >
              {chatLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={s.sendIcon}>↑</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Exercises Tab (ExerciseDB) ── */}
      {tab === "exercises" && (
        <ScrollView
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Search bar */}
          <View style={s.exSearchRow}>
            <View style={s.exSearchWrap}>
              <Text style={{ fontSize: 14 }}>🔍</Text>
              <TextInput
                value={exQuery}
                onChangeText={setExQuery}
                placeholder="Search exercises..."
                placeholderTextColor={COLORS.subtext}
                style={[s.exSearchIn, { outlineStyle: "none" }] as any}
                onSubmitEditing={() => searchEx(exQuery)}
                returnKeyType="search"
              />
            </View>
            <TouchableOpacity
              style={s.exSearchBtn}
              onPress={() => searchEx(exQuery)}
            >
              <Text style={s.exSearchBtnTxt}>Go</Text>
            </TouchableOpacity>
          </View>

          {/* Muscle filter pills — using ExerciseDB exact target names */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: SPACING.md }}
          >
            <View
              style={{ flexDirection: "row", gap: 8, paddingRight: SPACING.md }}
            >
              {[
                { label: "Chest", api: "pectorals" },
                { label: "Back", api: "lats" },
                { label: "Shoulders", api: "delts" },
                { label: "Biceps", api: "biceps" },
                { label: "Triceps", api: "triceps" },
                { label: "Abs", api: "abs" },
                { label: "Glutes", api: "glutes" },
                { label: "Quads", api: "quads" },
                { label: "Hamstrings", api: "hamstrings" },
                { label: "Calves", api: "calves" },
                { label: "Cardio", api: "cardiovascular system" },
              ].map((m) => (
                <TouchableOpacity
                  key={m.api}
                  style={[
                    s.musclePill,
                    exMuscle === m.api && s.musclePillActive,
                  ]}
                  onPress={() => {
                    setExMuscle(m.api);
                    setExError("");
                    searchEx(undefined, m.api);
                  }}
                >
                  <Text
                    style={[
                      s.musclePillTxt,
                      exMuscle === m.api && s.musclePillTxtActive,
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Browse by muscle button */}
          {exResults.length === 0 && !exLoading && (
            <TouchableOpacity
              style={s.browseMuscleBtn}
              onPress={() => {
                setExResults(LOCAL_EXERCISES[exMuscle] ?? []);
                searchEx();
              }}
            >
              <Text style={s.browseMuscleIco}>💪</Text>
              <Text style={s.browseMuscleTxt}>Browse {exMuscle} exercises</Text>
            </TouchableOpacity>
          )}

          {exError ? (
            <View style={s.exWarn}>
              <Text style={s.exWarnIco}>⚠️</Text>
              <Text style={s.exWarnTxt}>{exError}</Text>
            </View>
          ) : null}

          {exLoading && (
            <View style={{ alignItems: "center", padding: SPACING.xl }}>
              <ActivityIndicator color={COLORS.primary} size="large" />
              <Text
                style={{
                  color: COLORS.subtext,
                  marginTop: SPACING.md,
                  fontSize: FONT.sm,
                }}
              >
                Loading exercises...
              </Text>
            </View>
          )}

          {/* Results */}
          {exResults.map((ex: any) => (
            <View key={ex.id} style={s.exCard}>
              <View style={s.exCardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={s.exName}>
                    {ex.name?.replace(/(^\w|\s\w)/g, (m: string) =>
                      m.toUpperCase(),
                    )}
                  </Text>
                  <View style={s.exTags}>
                    <View
                      style={[
                        s.exTag,
                        {
                          backgroundColor: COLORS.primaryDim,
                          borderColor: COLORS.primary + "40",
                        },
                      ]}
                    >
                      <Text style={[s.exTagTxt, { color: COLORS.primary }]}>
                        {ex.target}
                      </Text>
                    </View>
                    <View
                      style={[
                        s.exTag,
                        {
                          backgroundColor: COLORS.accentDim,
                          borderColor: COLORS.accent + "40",
                        },
                      ]}
                    >
                      <Text style={[s.exTagTxt, { color: COLORS.accent }]}>
                        {ex.equipment}
                      </Text>
                    </View>
                    <View
                      style={[
                        s.exTag,
                        {
                          backgroundColor: COLORS.amberDim,
                          borderColor: COLORS.amber + "40",
                        },
                      ]}
                    >
                      <Text style={[s.exTagTxt, { color: COLORS.amber }]}>
                        {ex.bodyPart}
                      </Text>
                    </View>
                  </View>
                </View>
                {ex.gifUrl && (
                  <Image
                    source={{ uri: ex.gifUrl }}
                    style={s.exGif}
                    resizeMode="cover"
                  />
                )}
              </View>
              {ex.secondaryMuscles?.length > 0 && (
                <Text style={s.exSecondary}>
                  Also works: {ex.secondaryMuscles.slice(0, 3).join(", ")}
                </Text>
              )}
              {ex.instructions?.length > 0 && (
                <Text style={s.exInstr} numberOfLines={2}>
                  {ex.instructions[0]}
                </Text>
              )}
            </View>
          ))}
          <View style={{ height: 100 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  headerSub: {
    color: COLORS.amber,
    fontSize: 10,
    fontWeight: FONT.black,
    letterSpacing: 2,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: FONT.xxl,
    fontWeight: FONT.black,
    marginTop: 2,
  },
  aiBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.accentDim,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.accent + "40",
  },
  aiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.accent,
  },
  aiLabel: {
    color: COLORS.accent,
    fontSize: FONT.xs,
    fontWeight: FONT.black,
    letterSpacing: 1,
  },

  // Tabs
  tabRow: {
    flexDirection: "row",
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: "center",
  },
  tabActive: { backgroundColor: COLORS.card, ...SHADOW.card },
  tabText: { color: COLORS.subtext, fontSize: FONT.sm, fontWeight: FONT.bold },
  tabTextActive: { color: COLORS.text, fontWeight: FONT.black },

  content: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xxl },

  // Stats bar
  statsBar: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  statItem: { flex: 1, alignItems: "center" },
  statVal: { fontSize: FONT.md, fontWeight: FONT.black },
  statKey: {
    color: COLORS.subtext,
    fontSize: 9,
    fontWeight: FONT.black,
    letterSpacing: 1,
    marginTop: 3,
  },
  statDivider: { width: 1, backgroundColor: COLORS.border, marginVertical: 4 },

  // Loading
  loadingWrap: {
    alignItems: "center",
    paddingVertical: SPACING.xxl,
    gap: SPACING.md,
  },
  loadingText: {
    color: COLORS.subtext,
    fontSize: FONT.sm,
    fontWeight: FONT.medium,
  },

  // Score card
  scoreCard: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    alignItems: "center",
    gap: SPACING.md,
    ...SHADOW.card,
  },
  scoreRight: { flex: 1 },
  insightStatus: {
    color: COLORS.text,
    fontSize: FONT.xxl,
    fontWeight: FONT.black,
    letterSpacing: 1,
    marginBottom: 6,
  },
  insightSummary: {
    color: COLORS.textMuted,
    fontSize: FONT.sm,
    lineHeight: 20,
  },

  // Empty
  emptyWrap: {
    alignItems: "center",
    paddingVertical: SPACING.xxl,
    paddingHorizontal: SPACING.lg,
  },
  emptyIcon: { fontSize: 48, marginBottom: SPACING.md },
  emptyTitle: {
    color: COLORS.text,
    fontSize: FONT.xl,
    fontWeight: FONT.black,
    marginBottom: SPACING.sm,
  },
  emptySub: {
    color: COLORS.subtext,
    fontSize: FONT.sm,
    textAlign: "center",
    lineHeight: 22,
  },

  // Analyze button
  analyzeBtn: {
    backgroundColor: COLORS.violet,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: SPACING.md,
    ...SHADOW.card,
  },
  analyzeBtnLoading: { opacity: 0.7 },
  analyzeBtnIcon: { color: "#fff", fontSize: 16 },
  analyzeBtnText: { color: "#fff", fontSize: FONT.lg, fontWeight: FONT.black },

  // Chat
  chatContainer: { flex: 1 },
  chatScroll: { padding: SPACING.lg, paddingBottom: SPACING.sm },

  suggestWrap: { maxHeight: 44, marginBottom: SPACING.sm },
  suggestChip: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  suggestText: {
    color: COLORS.textMuted,
    fontSize: FONT.xs,
    fontWeight: FONT.semibold,
  },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: SPACING.md,
    paddingBottom: 85, // Add offset for the absolutely positioned Custom Tab Bar
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: SPACING.sm,
    backgroundColor: COLORS.bg,
  },
  chatInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
    fontSize: FONT.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    maxHeight: 120,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.violet,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOW.card,
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendIcon: { color: "#fff", fontSize: 18, fontWeight: FONT.black },
  imgBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  imgBtnTxt: { fontSize: 18 },
  pendingImgWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    padding: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  pendingImg: { width: 56, height: 56, borderRadius: RADIUS.sm },
  pendingImgRemove: {
    position: "absolute",
    top: 6,
    left: 48,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.rose,
    alignItems: "center",
    justifyContent: "center",
  },
  pendingImgRemoveTxt: { color: "#fff", fontSize: 9, fontWeight: FONT.black },
  pendingImgLabel: {
    color: COLORS.accent,
    fontSize: FONT.xs,
    fontWeight: FONT.semibold,
  },

  // ── Exercise Tab ──────────────────────────
  exSearchRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  exSearchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  exSearchIn: {
    flex: 1,
    color: COLORS.text,
    fontSize: FONT.md,
    paddingVertical: 12,
  },
  exSearchBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  exSearchBtnTxt: { color: "#fff", fontSize: FONT.sm, fontWeight: FONT.black },
  musclePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  musclePillActive: {
    backgroundColor: COLORS.primaryDim,
    borderColor: COLORS.primary + "60",
  },
  musclePillTxt: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    fontWeight: FONT.bold,
  },
  musclePillTxtActive: { color: COLORS.primary },
  browseMuscleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  browseMuscleIco: { fontSize: 24 },
  browseMuscleTxt: {
    color: COLORS.primary,
    fontSize: FONT.md,
    fontWeight: FONT.black,
  },
  exWarn: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.amberDim,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.amber + "40",
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  exWarnIco: { fontSize: 13 },
  exWarnTxt: {
    color: COLORS.amber,
    fontSize: FONT.xs,
    flex: 1,
    lineHeight: 17,
  },
  exCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  exCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md,
  },
  exName: {
    color: COLORS.text,
    fontSize: FONT.md,
    fontWeight: FONT.black,
    marginBottom: SPACING.sm,
    flex: 1,
  },
  exTags: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  exTag: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  exTagTxt: { fontSize: 9, fontWeight: FONT.black, letterSpacing: 0.5 },
  exGif: {
    width: 80,
    height: 80,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
  },
  exSecondary: {
    color: COLORS.subtext,
    fontSize: FONT.xs,
    marginTop: SPACING.sm,
  },
  exInstr: {
    color: COLORS.textMuted,
    fontSize: FONT.xs,
    lineHeight: 18,
    marginTop: SPACING.xs,
  },
});
