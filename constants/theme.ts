// ─────────────────────────────────────────────
//  Design tokens — based on the Apple design analysis (DESIGN-apple.md).
//
//  Rules this file encodes:
//  • ONE interactive colour ("Iris", a lavender that belongs to the dusk
//    gradient). Anything tappable is Iris; nothing else is.
//  • Health-area colours (food, water, sleep…) are DATA colours only — used for
//    meters and charts, never for buttons or links.
//  • No shadows on UI chrome. The page sits on one quiet gradient ("dusk":
//    indigo into aubergine in dark mode, lavender into blush in light), and
//    cards float on it as soft, very rounded surfaces.
//  • Type ladder 300 / 400 / 600 / 700 — weight 500 is deliberately absent.
// ─────────────────────────────────────────────
import { Platform, TextStyle } from "react-native";

export type ColorScheme = "light" | "dark";

/** Health-area data colours. Never use these for interactive elements. */
// A dusk family: soft, slightly desaturated tones drawn from the same
// indigo-to-aubergine sky as the background, so charts sit in the page
// instead of shouting over it. Macros are rose / periwinkle / lilac.
export const DATA = {
  calories: "#F49A6C", // apricot, the low sun
  protein: "#E27FA9", // dusty rose
  carbs: "#7EA4F7", // periwinkle
  fat: "#B49BF2", // lilac
  training: "#EE7A7F", // coral
  steps: "#5CC6AE", // mint
  water: "#5DB6EC", // evening sky
  sleep: "#8E86F2", // indigo
  weight: "#CFA283", // sand
} as const;
export type DataKey = keyof typeof DATA;

/**
 * The activity rings are the hero of Today, so they glow: brighter, more
 * saturated versions of their areas' colours (exercise, steps, protein).
 */
/**
 * The brand gradient (the logo's sky): iris into orchid. Fills the main
 * call to action, the Quick add button and the avatar, always with white on top.
 */
export const GRADIENT = ["#5a4ad6", "#8b4fc6"] as const;

export const RING = {
  exercise: "#FF4F7E", // hot rose
  move: "#35EDC0", // electric mint
  fuel: "#B784FF", // bright violet
} as const;

const light = {
  canvas: "#f3f2f8", // page background (under the gradient)
  bgTop: "#eceefb",
  bgBottom: "#f8eef1",
  surface: "#ffffff", // cards
  surfacePearl: "#fafafc", // secondary buttons
  tile: "#272729", // dark feature tile
  tile2: "#2a2a2c",
  ink: "#1d1d1f",
  inkMuted: "#6e6e73",
  inkSubtle: "#86868b",
  onTile: "#ffffff",
  onTileMuted: "#cccccc",
  hairline: "rgba(30,20,70,0.07)",
  divider: "#f0eef5",
  chip: "rgba(210,210,215,0.64)",
  thumb: "#ffffff", // the selected segment, raised on its track
  raised: "#f7f6fb", // grouped lists inside a sheet or card
  primary: "#5b49d6", // Iris — the only "tap me" colour
  primaryFocus: "#6d5ce6",
  primaryOnTile: "#b3a8ff",
  onPrimary: "#ffffff",
  danger: "#d70015",
  success: "#248a3d",
  track: "rgba(0,0,0,0.06)",
  trackOnTile: "rgba(255,255,255,0.14)",
  frosted: "rgba(245,245,247,0.8)",
};

export type Palette = typeof light;

const dark: Palette = {
  canvas: "#0e0d1c",
  bgTop: "#0f1026",
  bgBottom: "#2a1530",
  surface: "#1a1729",
  surfacePearl: "#2b2740",
  tile: "#221e36",
  tile2: "#2a2540",
  ink: "#f5f5f7",
  inkMuted: "#a1a1a6",
  inkSubtle: "#8e8e93",
  onTile: "#ffffff",
  onTileMuted: "#cccccc",
  hairline: "rgba(255,255,255,0.07)",
  divider: "rgba(255,255,255,0.07)",
  chip: "rgba(255,255,255,0.09)",
  thumb: "rgba(255,255,255,0.16)",
  raised: "rgba(255,255,255,0.045)",
  // A light lavender fill with dark text: calm on the indigo page, and 9:1 contrast.
  primary: "#b3a8ff",
  primaryFocus: "#c9c1ff",
  primaryOnTile: "#b3a8ff",
  onPrimary: "#16122e",
  danger: "#ff453a",
  success: "#30d158",
  track: "rgba(255,255,255,0.09)",
  trackOnTile: "rgba(255,255,255,0.12)",
  frosted: "rgba(20,18,34,0.82)",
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
  lg: 26, // cards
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

/** Manrope: titles and big numbers. Geometric, with steady figures. */
function displayFont(weight: 600 | 700): TextStyle {
  const name = weight === 700 ? "Manrope_700Bold" : "Manrope_600SemiBold";
  if (Platform.OS === "web") return { fontFamily: `${name}, ${WEB_FONT}`, fontWeight: String(weight) as TextStyle["fontWeight"] };
  return { fontFamily: name };
}

const d = (size: number, weight: 600 | 700, lineHeight: number, letterSpacing: number): TextStyle => ({
  ...displayFont(weight),
  fontSize: size,
  lineHeight: Math.round(size * lineHeight),
  letterSpacing,
});

const t = (size: number, weight: Weight, lineHeight: number, letterSpacing: number): TextStyle => ({
  ...font(weight),
  fontSize: size,
  lineHeight: Math.round(size * lineHeight),
  // Inter tracks slightly wider than SF Pro; tighten display sizes a touch more.
  letterSpacing: Platform.OS === "ios" ? letterSpacing : letterSpacing - (size >= 20 ? size * 0.01 : 0),
});

export const TYPE = {
  hero: d(48, 700, 1.06, -1.2), // the one big number on a screen
  display: d(34, 700, 1.12, -0.8), // screen titles
  title: d(28, 700, 1.16, -0.5),
  tagline: d(21, 700, 1.2, -0.2), // card titles
  lead: t(19, 400, 1.32, -0.2),
  bodyStrong: t(17, 600, 1.24, -0.374),
  body: t(17, 400, 1.47, -0.374),
  caption: t(14, 400, 1.43, -0.224),
  captionStrong: t(14, 600, 1.29, -0.224),
  footnote: t(12, 400, 1.33, -0.12),
  metric: d(28, 700, 1.1, -0.6), // numbers in cards
  metricSm: d(21, 700, 1.15, -0.3),
  numeral: d(46, 700, 1.04, -1.4), // the big number on a home tile
} as const;
export type TypeVariant = keyof typeof TYPE;

/** Use on every number so digits line up and don't jitter while updating. */
export const TABULAR: TextStyle = { fontVariant: ["tabular-nums"] };
