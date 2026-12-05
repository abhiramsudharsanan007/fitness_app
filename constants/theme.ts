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
  inkMuted: "#5c5b63", // 4.5:1+ on every light surface (WCAG AA)
  inkSubtle: "#6b6a72",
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
  success: "#1e7b36",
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
// One family everywhere: Manrope. Its rounded, geometric shapes match the
// soft tiles and the logo, and its figures stay steady in big numbers.
// Loaded per weight on phones (no synthetic bolding) and as one variable
// font on the web.
type Weight = 300 | 400 | 500 | 600 | 700 | 800;
const MANROPE: Record<Weight, string> = {
  300: "Manrope_300Light",
  400: "Manrope_400Regular",
  500: "Manrope_500Medium",
  600: "Manrope_600SemiBold",
  700: "Manrope_700Bold",
  800: "Manrope_800ExtraBold",
};

/** Web: the Manrope variable font, falling back to the system UI font while it loads. */
const WEB_FONT = 'Manrope, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export function font(weight: Weight): TextStyle {
  if (Platform.OS === "web") return { fontFamily: WEB_FONT, fontWeight: String(weight) as TextStyle["fontWeight"] };
  return { fontFamily: MANROPE[weight] };
}

const d = (size: number, weight: 600 | 700 | 800, lineHeight: number, letterSpacing: number): TextStyle => ({
  ...font(weight),
  fontSize: size,
  lineHeight: Math.round(size * lineHeight),
  letterSpacing,
});

// Manrope runs a little wide, so text sizes get slightly tighter tracking.
const t = (size: number, weight: Weight, lineHeight: number, letterSpacing: number): TextStyle => ({
  ...font(weight),
  fontSize: size,
  lineHeight: Math.round(size * lineHeight),
  letterSpacing,
});

export const TYPE = {
  // Headlines in ExtraBold with tight tracking; reading text in Medium, which
  // holds up on the dark dusk backgrounds where Regular looks thin and cheap.
  hero: d(48, 800, 1.06, -1.4), // the one big number on a screen
  display: d(34, 800, 1.12, -1), // screen titles
  title: d(28, 800, 1.16, -0.7),
  tagline: d(21, 700, 1.2, -0.3), // card titles
  lead: t(19, 500, 1.36, -0.3),
  bodyStrong: t(16, 600, 1.3, -0.2),
  body: t(16, 500, 1.5, -0.1),
  caption: t(14, 500, 1.43, 0),
  captionStrong: t(14, 600, 1.3, 0),
  footnote: t(12, 500, 1.35, 0.1),
  metric: d(28, 800, 1.1, -0.7), // numbers in cards
  metricSm: d(21, 700, 1.15, -0.3),
  numeral: d(46, 800, 1.04, -1.6), // the big number on a home tile
} as const;
export type TypeVariant = keyof typeof TYPE;

/** Use on every number so digits line up and don't jitter while updating. */
export const TABULAR: TextStyle = { fontVariant: ["tabular-nums"] };

const lum = (hex: string) => {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};

/**
 * A data colour made dark enough to read as large text on white (3:1, WCAG
 * AA for big numbers; pass 4.6 for small text). Dark mode keeps the colour as it is.
 */
export function readableOnLight(hex: string, min = 3.2): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let i = 0; i < 20 && 1.05 / (lum(`#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`) + 0.05) < min; i++) {
    [r, g, b] = [r, g, b].map((v) => Math.round(v * 0.9));
  }
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
