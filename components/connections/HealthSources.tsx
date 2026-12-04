// Samsung Health and Apple Health: how to export, pick the export, and what came in.
import { Platform, View } from "react-native";

import { Button, Meter, Notice, Row, StepList, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useStore } from "@/lib/store";
import { ImportedDays } from "./ImportedDays";
import { Source } from "./Source";
import type { HealthImport, HealthSource } from "./useHealthImport";

const isWeb = Platform.OS === "web";

function LastImport({ source }: { source: HealthSource }) {
  const last = useStore((s) => s.lastImport);
  if (last?.source !== source) return null;
  return (
    <Txt variant="caption" tone="muted" num>
      Last import {new Date(last.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}: {last.days} days, {last.weights} weigh-ins.
    </Txt>
  );
}

function Feedback({ imp, source }: { imp: HealthImport; source: HealthSource }) {
  const error = imp.errorFor(source);
  const done = imp.doneFor(source);
  return (
    <>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {done ? <Notice>{done}</Notice> : null}
    </>
  );
}

export function SamsungHealth({ imp }: { imp: HealthImport }) {
  const imported = useStore((s) => s.lastImport?.source === "Samsung Health");
  return (
    <Source
      icon="fitness"
      color={DATA.steps}
      name="Samsung Health"
      status={imported ? "active" : "ready"}
      statusLabel={imported ? "Imported" : "Import"}
      what="Steps, sleep, weight, exercise and water from your Galaxy phone or watch"
    >
      <View style={{ gap: SPACE.md }}>
        <LastImport source="Samsung Health" />
        <StepList
          items={[
            "On your phone, open Samsung Health, tap the menu, then Settings.",
            "Tap Download personal data and confirm. It saves a folder of CSV files to Downloads › Samsung Health.",
            "Choose that folder here (or the CSV files in it, or a .zip of it). Anything we don't use is skipped. It's read on this device, never uploaded.",
          ]}
        />
        <Row gap={10} wrap>
          {isWeb && <Button label="Choose the export folder" icon="folder-open-outline" onPress={imp.pickSamsungFolder} loading={imp.reading} />}
          <Button
            label={isWeb ? "Choose files or a .zip" : "Choose exported files"}
            icon="document-outline"
            variant={isWeb ? "secondary" : "primary"}
            onPress={imp.pickSamsungFiles}
            disabled={imp.reading}
          />
        </Row>
        <Feedback imp={imp} source="Samsung Health" />
        <ImportedDays source="Samsung Health" />
        <Txt variant="footnote" tone="subtle">
          Samsung doesn’t offer a web connection. For automatic sync, use Health Connect in the Zenith Android app.
        </Txt>
      </View>
    </Source>
  );
}

export function AppleHealth({ imp }: { imp: HealthImport }) {
  const imported = useStore((s) => s.lastImport?.source === "Apple Health");
  return (
    <Source
      icon="heart"
      color={DATA.training}
      name="Apple Health"
      status={imported ? "active" : "ready"}
      statusLabel={imported ? "Imported" : "Import"}
      what="Steps, sleep, weight, exercise minutes and water from your iPhone or Apple Watch"
    >
      <View style={{ gap: SPACE.md }}>
        <LastImport source="Apple Health" />
        <StepList
          items={[
            "On your iPhone, open the Health app and tap your profile picture.",
            "Tap Export All Health Data. It makes a file called export.zip; save it to Files or send it to this device.",
            "Choose export.zip here. Even large exports are read on this device in a minute or two, never uploaded.",
          ]}
        />
        {imp.progress !== null ? (
          <View style={{ gap: 6 }}>
            <Txt variant="caption" tone="muted" num>
              Reading your export: {Math.round(imp.progress * 100)}%
            </Txt>
            <Meter value={imp.progress} max={1} color={DATA.training} height={6} />
          </View>
        ) : (
          <Row>
            <Button label="Choose export.zip" icon="folder-open-outline" onPress={imp.pickApple} disabled={!isWeb} />
          </Row>
        )}
        <Feedback imp={imp} source="Apple Health" />
        <ImportedDays source="Apple Health" />
        <Txt variant="footnote" tone="subtle">
          When the same walk is counted by your iPhone and your Watch, it’s counted once, like the Health app does.
        </Txt>
      </View>
    </Source>
  );
}
