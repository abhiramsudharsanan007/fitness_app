// Help: how the app works, in short topics you can open, with a search box.
// /help?topic=food opens one topic straight away (used by "How this works"
// links on cards). Content lives in lib/help.ts.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Card, Field, IconBadge, Screen, Txt } from "@/components/ui";
import { Ionicons } from "@/components/ui/Icon";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { HELP, HelpTopic, searchHelp } from "@/lib/help";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function Topic({ t, open, onToggle }: { t: HelpTopic; open: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  return (
    <Card padded={false}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        accessibilityLabel={`${t.title}. ${t.summary}`}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.7 }]}
      >
        <IconBadge icon={t.icon as IconName} color={c.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong">{t.title}</Txt>
          <Txt variant="caption" tone="muted">
            {t.summary}
          </Txt>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={c.inkSubtle} />
      </Pressable>
      {open && (
        <View style={styles.body}>
          {t.points.map((p) => (
            <View key={p} style={styles.point}>
              <Txt tone="muted">•</Txt>
              <Txt style={{ flex: 1 }}>{p}</Txt>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

export default function Help() {
  const router = useRouter();
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(() => new Set(topic && HELP.some((t) => t.key === topic) ? [topic] : []));
  const topics = useMemo(() => searchHelp(query), [query]);
  const searching = query.trim().length > 0;

  const toggle = (key: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <Screen title="Help" subtitle="How the app works" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
      <View style={{ gap: SPACE.md, maxWidth: 760 }}>
        <Field label="Search help" value={query} onChangeText={setQuery} placeholder="e.g. barcode, protein, sync" />
        {topics.map((t) => (
          <Topic key={t.key} t={t} open={searching || open.has(t.key)} onToggle={() => toggle(t.key)} />
        ))}
        {!topics.length && (
          <Txt tone="muted" accessibilityLiveRegion="polite">
            Nothing matches &ldquo;{query}&rdquo;. Try another word, or ask the Coach.
          </Txt>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  body: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  point: { flexDirection: "row", gap: 10 },
});
