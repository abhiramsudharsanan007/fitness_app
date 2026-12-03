import { describe, expect, it } from "vitest";

import { readScannedCode } from "@/lib/codes";

describe("readScannedCode", () => {
  it("keeps a plain EAN-13 barcode", () => {
    expect(readScannedCode("8901234567890")).toEqual({ kind: "product", code: "8901234567890" });
  });

  it("keeps a 12-digit UPC as it is", () => {
    expect(readScannedCode(" 036000291452 ")).toEqual({ kind: "product", code: "036000291452" });
  });

  it("shortens a 14-digit GTIN with a leading zero to 13 digits", () => {
    expect(readScannedCode("08901234567890")).toEqual({ kind: "product", code: "8901234567890" });
  });

  it("reads the product number from a GS1 Digital Link QR code", () => {
    expect(readScannedCode("https://id.gs1.org/01/08901234567890/10/ABC")).toEqual({ kind: "product", code: "8901234567890" });
    expect(readScannedCode("https://brand.example/gtin/5012345678900")).toEqual({ kind: "product", code: "5012345678900" });
    expect(readScannedCode("https://brand.example/p?gtin=5012345678900")).toEqual({ kind: "product", code: "5012345678900" });
  });

  it("reads a GS1 element string", () => {
    expect(readScannedCode("(01)08901234567890(17)261231")).toEqual({ kind: "product", code: "8901234567890" });
    expect(readScannedCode("010890123456789017261231")).toEqual({ kind: "product", code: "8901234567890" });
  });

  it("treats any other web address as a link", () => {
    expect(readScannedCode("https://example.com/menu")).toEqual({ kind: "link", url: "https://example.com/menu" });
  });

  it("treats anything else as text", () => {
    expect(readScannedCode("WIFI:S:home;T:WPA;P:secret;;")).toEqual({ kind: "text", text: "WIFI:S:home;T:WPA;P:secret;;" });
    expect(readScannedCode("1234")).toEqual({ kind: "text", text: "1234" });
  });
});
