// "How this works": a small link to one Help topic (app/help.tsx).
import { useRouter } from "expo-router";

import { Button } from "./Button";

export function HelpLink({ topic, label = "How this works" }: { topic: string; label?: string }) {
  const router = useRouter();
  return <Button label={label} icon="help-circle-outline" variant="plain" size="sm" onPress={() => router.push({ pathname: "/help", params: { topic } })} />;
}
