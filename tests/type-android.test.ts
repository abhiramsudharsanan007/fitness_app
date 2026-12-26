import { expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "android" } }));

import { TYPE } from "@/constants/theme";

it("gives every text style enough height on Android for the tail of a g", () => {
  for (const [name, s] of Object.entries(TYPE)) expect(s.lineHeight! / s.fontSize!, name).toBeGreaterThanOrEqual(1.34);
});
