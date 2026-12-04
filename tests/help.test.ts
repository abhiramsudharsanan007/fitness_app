import { describe, expect, it } from "vitest";

import { HELP, searchHelp } from "@/lib/help";

describe("searchHelp", () => {
  it("returns every topic for an empty search", () => {
    expect(searchHelp("  ")).toHaveLength(HELP.length);
  });
  it("finds topics by any of their words", () => {
    expect(searchHelp("barcode").map((t) => t.key)).toEqual(expect.arrayContaining(["food", "trouble"]));
    expect(searchHelp("plates per side").map((t) => t.key)).toEqual(["train"]);
    expect(searchHelp("zzzz")).toEqual([]);
  });
  it("has unique keys", () => {
    expect(new Set(HELP.map((t) => t.key)).size).toBe(HELP.length);
  });
});
