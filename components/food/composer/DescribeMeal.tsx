// "Describe" step: type what you ate, the AI estimates it.
import { StyleSheet, View } from "react-native";

import { Button, Field, Row } from "@/components/ui";
import { SPACE } from "@/constants/theme";

const EXAMPLES = [
  "2 eggs, toast and a coffee with milk",
  "Chicken biryani, 1 plate, and raita",
  "Masala dosa with sambar",
  "Greek yogurt with banana",
];

export function DescribeMeal({
  text,
  onChangeText,
  error,
  busy,
  onEstimate,
  onManual,
}: {
  text: string;
  onChangeText: (t: string) => void;
  error: string;
  busy: boolean;
  onEstimate: () => void;
  onManual: () => void;
}) {
  return (
    <View style={{ gap: SPACE.md }}>
      <Field
        value={text}
        onChangeText={onChangeText}
        placeholder="e.g. 2 chapatis with dal and a bowl of curd"
        multiline
        style={{ minHeight: 72, textAlignVertical: "top" }}
        error={error}
        onSubmitEditing={onEstimate}
        blurOnSubmit
      />
      {!text && (
        <View style={styles.examples}>
          {EXAMPLES.map((e) => (
            <Button key={e} label={e} variant="pearl" size="sm" onPress={() => onChangeText(e)} />
          ))}
        </View>
      )}
      <Row gap={10} wrap>
        <Button label="Estimate calories" icon="sparkles" onPress={onEstimate} loading={busy} disabled={!text.trim()} />
        <Button label="Enter manually" variant="plain" onPress={onManual} />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  examples: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
