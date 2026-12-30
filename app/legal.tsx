// Privacy policy and terms, in plain words. Reachable signed in or not
// (linked from sign-up and the Account sheet). Keep this in step with what
// the app actually does whenever data handling changes.
import { useRouter } from "expo-router";
import { View } from "react-native";

import { Card, Screen, Txt } from "@/components/ui";
import { APP_NAME, CONTACT_URL, LEGAL_UPDATED } from "@/constants/brand";
import { SPACE } from "@/constants/theme";
import { useGoHome } from "@/hooks/use-home";

type Section = { title: string; points: string[] };

const PRIVACY: Section[] = [
  {
    title: "What we keep",
    points: [
      "Your email address and the name you give us, to sign you in.",
      "What you log: meals, workouts, steps, water, sleep, weight, measurements, goals and preferences.",
      "Nothing from phone sensors, contacts, location or other apps. Imports from Samsung Health or Apple Health happen only when you pick the export file yourself, and the file is read on your device.",
    ],
  },
  {
    title: "Where it lives",
    points: [
      "On your device, so the app works offline.",
      "In your account on Supabase (a hosted Postgres database in Mumbai, India), so it syncs between your devices. Each account can reach only its own rows.",
      "Coach chats and a workout in progress stay on your device.",
    ],
  },
  {
    title: "Who else sees it",
    points: [
      "When you use an AI feature (coach, describing or photographing a meal, weekly review), our server sends the AI provider only what that request needs: a short numeric summary of your goals and recent days, your question, and the photo if you attached one. Today that is Google Gemini, with Groq as a backup. Photos aren’t stored, by us or by the app on your device: a meal photo is used for the estimate and then dropped.",
      "Food search and barcode lookups send only the search words or barcode to Open Food Facts and USDA FoodData Central.",
      "No ads, no trackers, no selling or sharing your data with anyone else.",
    ],
  },
  {
    title: "Your control",
    points: [
      "Export everything as a backup or a spreadsheet from Connections.",
      "Reset all your data, or delete your account and everything in it, from the Account menu. Deletion is immediate and permanent.",
    ],
  },
];

const TERMS: Section[] = [
  {
    title: "Not medical advice",
    points: [
      `${APP_NAME} helps you track and understand your own habits. Numbers like calorie targets, AI estimates and coach replies are estimates, not medical advice. Talk to a doctor before big changes to diet or exercise, especially if you have a health condition, are pregnant or are under 18.`,
    ],
  },
  {
    title: "Using the app",
    points: [
      "Keep your password to yourself; you’re responsible for activity on your account.",
      "Don’t try to break, overload or misuse the service, including the AI features, which have daily limits.",
      `${APP_NAME} is a free personal project offered as is. Features can change, and we can’t promise it will always be available, so keep a backup of anything important.`,
    ],
  },
];

function Block({ heading, sections }: { heading: string; sections: Section[] }) {
  return (
    <Card>
      <View style={{ gap: SPACE.lg }}>
        <Txt variant="title">{heading}</Txt>
        {sections.map((s) => (
          <View key={s.title} style={{ gap: 6 }}>
            <Txt variant="bodyStrong">{s.title}</Txt>
            {s.points.map((p) => (
              <View key={p} style={{ flexDirection: "row", gap: 10 }}>
                <Txt tone="muted">•</Txt>
                <Txt tone="muted" style={{ flex: 1 }}>
                  {p}
                </Txt>
              </View>
            ))}
          </View>
        ))}
      </View>
    </Card>
  );
}

export default function Legal() {
  const router = useRouter();
  const goHome = useGoHome();
  return (
    <Screen title="Privacy and terms" subtitle={`Updated ${LEGAL_UPDATED}`} onBack={() => (router.canGoBack() ? router.back() : goHome())}>
      <View style={{ gap: SPACE.stack, maxWidth: 760 }}>
        <Block heading="Privacy" sections={PRIVACY} />
        <Block heading="Terms" sections={TERMS} />
        <Txt variant="caption" tone="muted" style={{ paddingHorizontal: 4 }}>
          Questions or a data request? Reach out via {CONTACT_URL}.
        </Txt>
      </View>
    </Screen>
  );
}
