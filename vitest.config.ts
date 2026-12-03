// Unit tests for the app's pure logic (importers, scanner codes, health maths).
// They run in Node; React Native is replaced by a tiny stub because the
// tested files only read Platform.OS from it.
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
      "react-native": path.resolve(__dirname, "tests/react-native-stub.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // Fixed time zone, so date keys are the same on every machine.
    env: { TZ: "Asia/Kolkata" },
  },
});
