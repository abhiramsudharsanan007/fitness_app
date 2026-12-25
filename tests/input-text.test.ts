import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  Platform: { OS: "android" },
  StyleSheet: { flatten: (s: unknown) => Object.assign({}, ...[s].flat(9).filter(Boolean)) },
}));

import { inputText } from "@/lib/input-text";

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : /\.tsx?$/.test(f) ? [join(dir, f)] : []));

describe("text boxes on Android", () => {
  it("leaves line height, font and tracking out entirely, not as undefined", () => {
    const s = inputText({ fontSize: 16, lineHeight: 24, fontFamily: "Manrope", letterSpacing: -0.1 }, false, { color: "red", height: undefined });
    expect(Object.keys(s).sort()).toEqual(["color", "fontSize"]);
  });

  it("is used by every TextInput in the app, and nothing sets lineHeight to undefined", () => {
    for (const f of ["app", "components"].flatMap(files)) {
      const src = readFileSync(f, "utf8");
      expect(src.match(/<TextInput\s/g)?.length ?? 0, f).toBe(src.match(/style=\{inputText\(/g)?.length ?? 0);
      expect(src, f).not.toMatch(/lineHeight: undefined/);
    }
  });
});
