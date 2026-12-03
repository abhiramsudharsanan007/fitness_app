// Placeholder while a lazily loaded part of the composer arrives.
import { ActivityIndicator, View } from "react-native";

export const Loading = () => (
  <View style={{ minHeight: 120, alignItems: "center", justifyContent: "center" }}>
    <ActivityIndicator />
  </View>
);
