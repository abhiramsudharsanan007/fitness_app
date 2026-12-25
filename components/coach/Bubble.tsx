// One chat message: the user's on the right, the coach's on the left with
// light formatting. Also the "Thinking" placeholder.
import { Image } from "expo-image";
import { router } from "expo-router";
import { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { GradientFill, Row, Txt } from "@/components/ui";
import { RADIUS } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { ChatMessage } from "@/lib/store";
import { LogCard } from "./LogCard";

/** Light formatting for model replies: bullets and bold markers. */
export function Reply({ text }: { text: string }) {
  const { c } = useTheme();
  const lines = text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .split("\n")
    .filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()));
  return (
    <View style={{ gap: 6 }}>
      {lines.map((line, i) => {
        const bullet = /^\s*[-*•]\s+/.test(line);
        const clean = line.replace(/^\s*[-*•]\s+/, "").replace(/^#+\s*/, "");
        if (!clean.trim()) return null;
        const content = clean.split(/\[exercise:([^\]\n]{1,70})\]/gi).map((part, index) => index % 2 ? (
          <Txt key={index} color={c.primary} style={{ textDecorationLine: "underline" }} accessibilityRole="link"
            accessibilityLabel={`View exercise guide for ${part.trim()}`}
            onPress={() => router.navigate({ pathname: "/train", params: { exercise: part.trim() } })}>{part}</Txt>
        ) : part);
        return bullet ? (
          <Row key={i} gap={8} align="flex-start" style={{ paddingLeft: 2 }}>
            <Txt tone="muted">•</Txt>
            <Txt style={{ flex: 1 }}>{content}</Txt>
          </Row>
        ) : (
          <Txt key={i}>{content}</Txt>
        );
      })}
    </View>
  );
}

/** The coach's side of the conversation: a bordered bubble on the left. */
function CoachBubble({ children, row }: { children: ReactNode; row?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.bubble, { backgroundColor: c.surface, borderColor: c.hairline, borderWidth: 1, borderBottomLeftRadius: 6 }, row && styles.inline]}>
        {children}
      </View>
    </View>
  );
}

export function Bubble({ m }: { m: ChatMessage }) {
  const image = m.imageUri ? <Image source={{ uri: m.imageUri }} style={styles.image} contentFit="cover" /> : null;
  if (m.role !== "user") {
    return (
      <CoachBubble>
        {image}
        <Reply text={m.text} />
        {m.action ? <LogCard m={m} /> : null}
      </CoachBubble>
    );
  }
  return (
    <View style={[styles.row, { justifyContent: "flex-end" }]}>
      <View style={[styles.bubble, { borderBottomRightRadius: 6, overflow: "hidden" }]}>
        <GradientFill tone="sky" />
        {image}
        <Txt color="#ffffff">{m.text}</Txt>
      </View>
    </View>
  );
}

export function Thinking() {
  const { c } = useTheme();
  return (
    <CoachBubble row>
      <ActivityIndicator size="small" color={c.inkSubtle} />
      <Txt tone="muted">Thinking</Txt>
    </CoachBubble>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  bubble: { maxWidth: "86%", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 11, gap: 8 },
  inline: { flexDirection: "row", alignItems: "center" },
  image: { width: 220, height: 160, borderRadius: RADIUS.md },
});
