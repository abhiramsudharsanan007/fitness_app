// Health Connect: automatic sync with Samsung Health (and Google Fit, Fitbit…)
// in the Android app. On the web it explains where the data comes from.
import { useState } from "react";
import { View } from "react-native";

import { Button, Notice, Row, StepList, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { HEALTH_CONNECT, syncDays } from "@/lib/health-connect-map";
import { HEALTH_CONNECT_SUPPORTED, openSettings } from "@/lib/health-connect";
import { connectHealthConnect, disconnectHealthConnect, syncHealthConnect } from "@/lib/health-sync";
import { useStore } from "@/lib/store";
import { ImportedDays } from "./ImportedDays";
import { Source } from "./Source";

const NAMES: Record<string, string> = {
  Steps: "steps",
  SleepSession: "sleep",
  ExerciseSession: "workouts",
  Weight: "weight",
  Hydration: "water",
};

/** "steps, sleep and weight" */
const list = (types: string[]) =>
  types
    .map((t) => NAMES[t])
    .filter(Boolean)
    .join(", ")
    .replace(/, ([^,]*)$/, " and $1");

function ago(at: number) {
  const min = Math.round((Date.now() - at) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function HealthConnect() {
  const hc = useStore((s) => s.healthConnect);
  const fromHc = useStore((s) => Object.values(s.daySources).some((d) => Object.values(d).includes(HEALTH_CONNECT)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!HEALTH_CONNECT_SUPPORTED) {
    return (
      <Source
        icon="logo-android"
        color={DATA.water}
        name="Health Connect"
        status={fromHc ? "active" : "soon"}
        statusLabel={fromHc ? "From your phone" : "Android app"}
        what="Automatic sync with Samsung Health, Google Fit, Fitbit and more"
      >
        <View style={{ gap: SPACE.md }}>
          <Txt variant="caption" tone="muted">
            {fromHc
              ? "Your Android phone keeps these days up to date. Open Zenith on the phone to fetch the latest."
              : "Install the Zenith Android app and tap Connect there. Your steps, sleep, workouts, weight and water then arrive by themselves and show here too."}
          </Txt>
          {fromHc ? <ImportedDays source={HEALTH_CONNECT} /> : null}
        </View>
      </Source>
    );
  }

  const run = async (work: () => Promise<string | null | void>) => {
    setBusy(true);
    setError("");
    try {
      const problem = await work();
      if (problem) setError(problem);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Source
      icon="logo-android"
      color={DATA.water}
      name="Health Connect"
      status={hc.on ? (hc.error ? "off" : "active") : "ready"}
      statusLabel={hc.on ? (hc.error ? "Needs attention" : "Connected") : "Connect"}
      what="Automatic sync with Samsung Health, Google Fit, Fitbit and more on this phone"
    >
      <View style={{ gap: SPACE.md }}>
        {hc.on ? (
          <>
            <Txt variant="caption" tone="muted">
              {hc.types?.length ? `Reading ${list(hc.types)}. ` : ""}
              {hc.syncedAt ? `Last updated ${ago(hc.syncedAt)}. ` : ""}
              {hc.background ? "Updates every so often in the background and whenever you open the app." : "Updates whenever you open the app."}
            </Txt>
            {hc.note ? <Notice tone={hc.error ? "danger" : "success"}>{hc.note}</Notice> : null}
            <Row gap={10} wrap>
              <Button label="Update now" icon="sync" onPress={() => run(() => syncHealthConnect(true))} loading={busy} />
              <Button label="Choose data" icon="settings-outline" variant="secondary" onPress={openSettings} />
              <Button label="Stop syncing" variant="plain" destructive onPress={disconnectHealthConnect} />
            </Row>
            <ImportedDays source={HEALTH_CONNECT} />
            <Txt variant="footnote" tone="subtle">
              Numbers you type in yourself always win. Choose data opens Health Connect, where you can allow more or remove access.
            </Txt>
          </>
        ) : (
          <>
            <StepList
              items={[
                "In Samsung Health, open Settings › Health Connect and let it share your data. Most Galaxy phones already do.",
                "Tap Connect below and allow steps, sleep, exercise, weight and hydration.",
                `Zenith reads the last ${syncDays(null).length} days straight away, then keeps up by itself. Nothing is written back.`,
              ]}
            />
            <Row>
              <Button label="Connect" icon="link" onPress={() => run(connectHealthConnect)} loading={busy} />
            </Row>
          </>
        )}
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </View>
    </Source>
  );
}
