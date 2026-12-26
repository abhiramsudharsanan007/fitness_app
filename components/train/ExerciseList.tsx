import { type ComponentProps, lazy, Suspense } from "react";
import { ActivityIndicator } from "react-native";

// Keep the catalog and its form instructions out of the first web load.
const ExerciseBrowser = lazy(() => import("./ExerciseBrowser"));

export function ExerciseList(props: ComponentProps<typeof ExerciseBrowser>) {
  return (
    <Suspense fallback={<ActivityIndicator accessibilityLabel="Loading exercises" />}>
      <ExerciseBrowser {...props} />
    </Suspense>
  );
}
