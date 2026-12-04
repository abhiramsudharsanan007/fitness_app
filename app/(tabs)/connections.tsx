// Connections: every source that feeds the user's health data. The pieces
// live in components/connections.
import { router } from "expo-router";
import { View } from "react-native";

import { ConnectionsHero } from "@/components/connections/Hero";
import { HealthConnect } from "@/components/connections/HealthConnect";
import { AppleHealth, SamsungHealth } from "@/components/connections/HealthSources";
import { ImportPreviewSheet } from "@/components/connections/ImportPreviewSheet";
import { Services, useServerStatus } from "@/components/connections/Services";
import { useHealthImport } from "@/components/connections/useHealthImport";
import { YourData } from "@/components/connections/YourData";
import { Button, Screen } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { HEALTH_CONNECT_SUPPORTED } from "@/lib/health-connect";
import { useStore } from "@/lib/store";

export default function Connections() {
  const imp = useHealthImport();
  const server = useServerStatus();
  const imported = useStore((s) => !!s.lastImport);
  const linked = useStore((s) => s.healthConnect.on);
  // Food databases and your own data are always on; the rest depends on setup.
  const active = 3 + (server?.aiReady ? 1 : 0) + (server?.aiFallback ? 1 : 0) + (imported ? 1 : 0) + (linked ? 1 : 0);

  return (
    <Screen title="Connections" subtitle="Everything that feeds your health data" action={<Button label="Done" variant="plain" onPress={() => router.navigate("/trends?view=body")} />}>
      <View style={{ gap: SPACE.stack }}>
        <ConnectionsHero active={active} />
        {/* On the phone, automatic sync comes first; on the web it's the explainer after the imports. */}
        {HEALTH_CONNECT_SUPPORTED ? <HealthConnect /> : null}
        <SamsungHealth imp={imp} />
        <AppleHealth imp={imp} />
        {HEALTH_CONNECT_SUPPORTED ? null : <HealthConnect />}
        <Services server={server} />
        <YourData />
      </View>
      <ImportPreviewSheet imp={imp} />
    </Screen>
  );
}
