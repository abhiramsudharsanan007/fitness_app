// ─────────────────────────────────────────────
//  Design tokens: "Daybreak".
//
//  Zenith is the sun's highest point, so the app is a landscape at first
//  light: night-blue pages, one gold sun, and the user's days as mountains
//  (components/ui/Range.tsx). Rules this file encodes:
//  • Gold means go: the main action on a screen, and a finished day.
//  • Sky blue means tap: links, selected states, focus.
//  • Health-area colours (food, water, sleep…) are DATA colours only.
//  • No shadows on UI chrome; cards are calm, solid surfaces.
// ─────────────────────────────────────────────
import { Platform, TextStyle } from "react-native";

export type ColorScheme = "light" | "dark";

/** Health-area data colours. Never use these for interactive elements. */
// Soft, slightly desaturated tones, so charts sit in the page instead of
// shouting over it. Macros are rose / periwinkle / lilac.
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
/** The sun: fills the main call to action, the Quick add button and the avatar, always with ON_SUN on top. */
export const GRADIENT = ["#ffcf6b", "#ffa04f"] as const;
export const ON_SUN = "#2b1700";
export const SUN = "#ffc145";
/** The morning sky: behind summary cards and the user's chat bubbles, always with white on top. */
export const SKY = ["#143f73", "#1f5f8c"] as const;

export const RING = {
  exercise: "#FF4F7E", // hot rose
  move: "#35EDC0", // electric mint
  fuel: "#B784FF", // bright violet
} as const;

const light = {
  canvas: "#f0f4f9", // page background (under the gradient)
  bgTop: "#e6eef8",
  bgBottom: "#fdf4e7",
  surface: "#ffffff", // cards
  surfacePearl: "#f8fafd", // secondary buttons
  tile: "#132238", // dark feature tile
  tile2: "#1a2d47",
  ink: "#101d2e",
  inkMuted: "#4d5b6d", // 4.5:1+ on every light surface (WCAG AA)
  inkSubtle: "#5c6a7c",
  onTile: "#ffffff",
  onTileMuted: "#c3cfdd",
  hairline: "rgba(16,40,80,0.09)",
  divider: "#e6ecf4",
  chip: "rgba(170,190,214,0.36)",
  thumb: "#ffffff", // the selected segment, raised on its track
  raised: "#f3f6fb", // grouped lists inside a sheet or card
  primary: "#155da8", // sky: the only "tap me" colour
  primaryFocus: "#2a7fd4",
  primaryOnTile: "#8cc8ff",
  onPrimary: "#ffffff",
  danger: "#d70015",
  success: "#1e7b36",
  track: "rgba(0,0,0,0.06)",
  trackOnTile: "rgba(255,255,255,0.14)",
  frosted: "rgba(244,248,253,0.84)",
};

export type Palette = typeof light;

const dark: Palette = {
  canvas: "#0b1420",
  bgTop: "#0d1b2e",
  bgBottom: "#10192a",
  surface: "#142134",
  surfacePearl: "#20314a",
  tile: "#182840",
  tile2: "#1f3350",
  ink: "#f2f6fb",
  inkMuted: "#a3b1c2",
  inkSubtle: "#8d9db0",
  onTile: "#ffffff",
  onTileMuted: "#c3cfdd",
  hairline: "rgba(190,220,255,0.08)",
  divider: "rgba(190,220,255,0.08)",
  chip: "rgba(170,205,245,0.13)",
  thumb: "rgba(180,212,248,0.2)",
  raised: "rgba(170,205,245,0.06)",
  // A light sky fill with dark text: calm on the night page, and high contrast.
  primary: "#8cc8ff",
  primaryFocus: "#b5dcff",
  primaryOnTile: "#8cc8ff",
  onPrimary: "#0a1a2c",
  danger: "#ff453a",
  success: "#30d158",
  track: "rgba(170,205,245,0.13)",
  trackOnTile: "rgba(170,205,245,0.16)",
  frosted: "rgba(17,30,48,0.86)",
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

// Android cuts off what doesn't fit the line: the tail of a "g" or a comma.
// Manrope's "g" needs 1.3 times its size, so the tight lines are for the web only.
const MIN_LINE = 1.34;
const line = (size: number, height: number) => (Platform.OS === "web" ? Math.round(size * height) : Math.ceil(size * Math.max(height, MIN_LINE)));
const d = (size: number, weight: 600 | 700 | 800, lineHeight: number, letterSpacing: number): TextStyle => ({
  ...font(weight),
  fontSize: size,
  lineHeight: line(size, lineHeight),
  letterSpacing,
});

// Manrope runs a little wide, so text sizes get slightly tighter tracking.
const t = (size: number, weight: Weight, lineHeight: number, letterSpacing: number): TextStyle => ({
  ...font(weight),
  fontSize: size,
  lineHeight: line(size, lineHeight),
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
