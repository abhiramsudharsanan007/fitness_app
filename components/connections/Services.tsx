// The services behind food lookup and AI, plus what's planned.
import { router } from "expo-router";
import { useEffect, useState } from "react";

import { Button, Cell, Grid, Txt } from "@/components/ui";
import { DATA } from "@/constants/theme";
import { serverStatus, ServerStatus } from "@/lib/api";
import { Source } from "./Source";

/** The backend's public status, or null when it can't be reached. undefined while checking. */
export function useServerStatus() {
  const [server, setServer] = useState<ServerStatus | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void serverStatus().then((s) => live && setServer(s));
    return () => {
      live = false;
    };
  }, []);
  return server;
}

export function Services({ server }: { server: ServerStatus | null | undefined }) {
  const checking = server === undefined;
  return (
    <Grid>
      <Cell>
        <Source icon="barcode" color={DATA.calories} name="Open Food Facts" status="active" statusLabel="Active" what="Exact label nutrition for 3 million+ packaged foods, by barcode or by name">
          <Button label="Scan a packet" variant="plain" icon="arrow-forward" onPress={() => router.navigate("/food")} />
        </Source>
      </Cell>
      <Cell>
        <Source icon="leaf" color={DATA.steps} name="USDA FoodData Central" status="active" statusLabel="Active" what="Lab-measured nutrition for thousands of everyday foods, used by Search in Eat">
          <Txt variant="caption" tone="muted">
            Plus about 100 common Indian and international foods built into the app, which work offline. No AI tokens used.
          </Txt>
        </Source>
      </Cell>
      <Cell>
        <Source
          icon="sparkles"
          color={DATA.sleep}
          name={`Google Gemini${server?.aiModel ? ` (${server.aiModel})` : ""}`}
          status={checking ? "soon" : server?.aiReady ? "active" : "off"}
          statusLabel={checking ? "Checking" : server?.aiReady ? "Active" : server === null ? "Server offline" : "Not set up"}
          what="Reads meal photos and descriptions, powers the coach and weekly review"
        >
          <Txt variant="caption" tone="muted">
            Photos are shrunk on your device and read at low resolution: about 400 tokens per meal photo, and repeats are free.
          </Txt>
        </Source>
      </Cell>
      <Cell>
        <Source
          icon="flash"
          color={DATA.training}
          name="Groq (Llama)"
          status={server?.aiFallback ? "active" : "soon"}
          statusLabel={server?.aiFallback ? "Standby" : "Optional"}
          what="Free backup AI for text and photos when Gemini is busy"
        >
          <Txt variant="caption" tone="muted">
            {server?.aiFallback ? "Takes over automatically if Gemini hits its limit." : "Add a free GROQ_API_KEY to backend/.env to switch it on."}
          </Txt>
        </Source>
      </Cell>
      <Cell>
        <Source icon="logo-android" color={DATA.water} name="Health Connect" status="soon" statusLabel="Android app" what="Automatic sync with Samsung Health, Google Fit, Fitbit and more on Android">
          <Txt variant="caption" tone="muted">
            Arrives with the Android build of this app. Samsung Health already shares its data with Health Connect on your phone.
          </Txt>
        </Source>
      </Cell>
      <Cell>
        <Source icon="bicycle" color="#FC4C02" name="Strava" status="soon" statusLabel="Planned" what="Runs, rides and walks fill your Exercise ring automatically">
          <Txt variant="caption" tone="muted">
            Linking Strava keeps a secret key on the server, so it comes once the app runs on its own server.
          </Txt>
        </Source>
      </Cell>
    </Grid>
  );
}
