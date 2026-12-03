// ─────────────────────────────────────────────
//  Design tokens — based on the Apple design analysis (DESIGN-apple.md).
//
//  Rules this file encodes:
//  • ONE interactive colour (Action Blue). Anything tappable is blue; nothing
//    else is.
//  • Health-area colours (food, water, sleep…) are DATA colours only — used for
//    meters and charts, never for buttons or links.
//  • No shadows on UI chrome, no decorative gradients. Elevation comes from
//    surface changes (parchment ↔ white ↔ dark tile) and hairlines.
//  • Type ladder 300 / 400 / 600 / 700 — weight 500 is deliberately absent.
// ─────────────────────────────────────────────
import { Platform, TextStyle } from "react-native";

export type ColorScheme = "light" | "dark";

/** Health-area data colours. Never use these for interactive elements. */
export const DATA = {
  calories: "#EF8A17",
  protein: "#C2459B",
  carbs: "#D9A400",
  fat: "#8C6BD1",
  training: "#E5484D",
  steps: "#46A758",
  water: "#0AA2C5",
  sleep: "#6E56CF",
  weight: "#A2764E",
} as const;
export type DataKey = keyof typeof DATA;

const light = {
  canvas: "#f5f5f7", // parchment — default page background
  surface: "#ffffff", // cards
  surfacePearl: "#fafafc", // secondary buttons
  tile: "#272729", // dark feature tile
  tile2: "#2a2a2c",
  ink: "#1d1d1f",
  inkMuted: "#6e6e73",
  inkSubtle: "#86868b",
  onTile: "#ffffff",
  onTileMuted: "#cccccc",
  hairline: "rgba(0,0,0,0.08)",
  divider: "#f0f0f0",
  chip: "rgba(210,210,215,0.64)",
  primary: "#0066cc", // Action Blue — the only "tap me" colour
  primaryFocus: "#0071e3",
  primaryOnTile: "#2997ff",
  onPrimary: "#ffffff",
  danger: "#d70015",
  success: "#248a3d",
  track: "rgba(0,0,0,0.06)",
  trackOnTile: "rgba(255,255,255,0.14)",
  frosted: "rgba(245,245,247,0.8)",
};

export type Palette = typeof light;

const dark: Palette = {
  canvas: "#000000",
  surface: "#1c1c1e",
  surfacePearl: "#2c2c2e",
  tile: "#272729",
  tile2: "#2a2a2c",
  ink: "#f5f5f7",
  inkMuted: "#a1a1a6",
  inkSubtle: "#8e8e93",
  onTile: "#ffffff",
  onTileMuted: "#cccccc",
  hairline: "rgba(255,255,255,0.10)",
  divider: "#2c2c2e",
  chip: "rgba(118,118,128,0.32)",
  primary: "#2997ff",
  primaryFocus: "#0071e3",
  primaryOnTile: "#2997ff",
  onPrimary: "#ffffff",
  danger: "#ff453a",
  success: "#30d158",
  track: "rgba(255,255,255,0.10)",
  trackOnTile: "rgba(255,255,255,0.14)",
  frosted: "rgba(22,22,23,0.8)",
};

export const PALETTES: Record<ColorScheme, Palette> = { light, dark };

export const SPACE = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 17,
  lg: 24,
  xl: 32,
  xxl: 48,
  section: 80,
  /** Space between cards and tiles on a page. */
  stack: 12,
} as const;

export const RADIUS = {
  xs: 5,
  sm: 8, // compact utility buttons, inline images
  md: 11, // pearl buttons, inputs
  lg: 18, // cards
  xl: 28, // feature tiles
  pill: 9999,
} as const;

/** Layout breakpoints. */
export const BREAKPOINT = {
  wide: 900, // sidebar navigation + two-column content
  xwide: 1200,
} as const;
export const CONTENT_MAX = 1080;

// ── Typography ───────────────────────────────
// iOS gets the real SF Pro via the system font. Everywhere else uses Inter,
// the recommended open substitute, loaded per weight (no synthetic bolding).
type Weight = 300 | 400 | 600 | 700;
const INTER: Record<Weight, string> = {
  300: "Inter_300Light",
  400: "Inter_400Regular",
  600: "Inter_600SemiBold",
  700: "Inter_700Bold",
};

/** Web: the Inter variable font, falling back to the system UI font while it loads. */
const WEB_FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export function font(weight: Weight): TextStyle {
  const fontWeight = String(weight) as TextStyle["fontWeight"];
  if (Platform.OS === "ios") return { fontWeight };
  if (Platform.OS === "web") return { fontFamily: WEB_FONT, fontWeight };
  return { fontFamily: INTER[weight] };
}

const t = (size: number, weight: Weight, lineHeight: number, letterSpacing: number): TextStyle => ({
  ...font(weight),
  fontSize: size,
  lineHeight: Math.round(size * lineHeight),
  // Inter tracks slightly wider than SF Pro; tighten display sizes a touch more.
  letterSpacing: Platform.OS === "ios" ? letterSpacing : letterSpacing - (size >= 20 ? size * 0.01 : 0),
});

export const TYPE = {
  hero: t(48, 600, 1.07, -0.28), // the one big number on a screen
  display: t(34, 600, 1.12, -0.374), // screen titles
  title: t(28, 600, 1.14, -0.2),
  tagline: t(21, 600, 1.19, 0.231), // card titles
  lead: t(19, 400, 1.32, -0.2),
  bodyStrong: t(17, 600, 1.24, -0.374),
  body: t(17, 400, 1.47, -0.374),
  caption: t(14, 400, 1.43, -0.224),
  captionStrong: t(14, 600, 1.29, -0.224),
  footnote: t(12, 400, 1.33, -0.12),
  metric: t(28, 600, 1.1, -0.4), // numbers in cards
  metricSm: t(21, 600, 1.15, -0.2),
} as const;
export type TypeVariant = keyof typeof TYPE;

/** Use on every number so digits line up and don't jitter while updating. */
export const TABULAR: TextStyle = { fontVariant: ["tabular-nums"] };
