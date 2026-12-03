// Make sense of whatever the scanner read: a barcode number, or a QR code.
// Food QR codes often carry the product's barcode number (GTIN) inside a
// GS1 Digital Link, e.g. https://id.gs1.org/01/08901234567890, which GS1 is
// rolling out on packs alongside barcodes. We pull the number out so
// the same Open Food Facts lookup works. Any other QR code is a plain link
// or text, which we show instead of looking up.

export type ScannedCode =
  | { kind: "product"; code: string }
  | { kind: "link"; url: string }
  | { kind: "text"; text: string };

/** 14-digit GTINs with a leading zero are the 13-digit EAN everyone uses. */
function normalise(digits: string) {
  let d = digits;
  while (d.length > 13 && d.startsWith("0")) d = d.slice(1);
  return d;
}

const isGtin = (d: string) => /^\d{8,14}$/.test(d);

export function readScannedCode(raw: string): ScannedCode {
  const text = raw.trim();
  const compact = text.replace(/\s/g, "");

  // A plain barcode number.
  if (isGtin(compact)) return { kind: "product", code: normalise(compact) };

  // GS1 element string: "(01)08901234567890(17)..." or "0108901234567890...".
  const element = /^(?:\]Q3|\]C1|\]d2)?\(?01\)?(\d{14})/.exec(compact);
  if (element) return { kind: "product", code: normalise(element[1]) };

  // A web address: look for a GS1 Digital Link product number in it.
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      const path = /\/(?:01|gtin)\/(\d{8,14})(?:\/|$)/.exec(url.pathname);
      const query = url.searchParams.get("gtin") ?? url.searchParams.get("01");
      const gtin = path?.[1] ?? (query && isGtin(query) ? query : null);
      if (gtin) return { kind: "product", code: normalise(gtin) };
    } catch {
      // not a valid URL; fall through and show it as text
    }
    return { kind: "link", url: text };
  }
  return { kind: "text", text };
}
