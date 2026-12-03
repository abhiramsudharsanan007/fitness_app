// ─────────────────────────────────────────────
//  PREMIUM FITNESS APP — THEME SYSTEM v2
// ─────────────────────────────────────────────

export const COLORS = {
  // Core backgrounds — deep obsidian layering
  bg: "#07070A",
  surface: "#0D0D12",
  card: "#111118",
  cardHover: "#16161F",
  border: "#1E1E2A",
  borderGlow: "#2A2A3D",

  // Brand primaries
  primary: "#5B8DEF", // electric cobalt
  primaryDim: "#1A2A4A",
  primaryGlow: "#5B8DEF33",

  // Accent
  accent: "#34EAA0", // neon mint
  accentDim: "#0D3325",
  accentGlow: "#34EAA033",

  // Warm amber for calories/energy
  amber: "#F5A623",
  amberDim: "#3A280A",
  amberGlow: "#F5A62333",

  // Rose for danger/burn
  rose: "#FF5E7A",
  roseDim: "#3A0F18",
  roseGlow: "#FF5E7A33",

  // Purple for AI/coach
  violet: "#A78BFA",
  violetDim: "#1E1533",
  violetGlow: "#A78BFA33",

  // Typography
  text: "#F0F0FA",
  textMuted: "#9090A8",
  subtext: "#55556A",

  // Gradients (used as arrays in LinearGradient)
  gradPrimary: ["#5B8DEF", "#3B6FD4"],
  gradAccent: ["#34EAA0", "#1DC47A"],
  gradCard: ["#111118", "#0D0D12"],
  gradAmber: ["#F5A623", "#E08B0A"],
  gradViolet: ["#A78BFA", "#7C5CDA"],
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const RADIUS = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 30,
  pill: 999,
};

export const FONT = {
  // Weights
  regular: "400" as const,
  medium: "500" as const,
  semibold: "600" as const,
  bold: "700" as const,
  extrabold: "800" as const,
  black: "900" as const,

  // Sizes
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 22,
  xxl: 28,
  hero: 40,
  mega: 56,
};

export const SHADOW = {
  primary: {
    shadowColor: "#5B8DEF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  accent: {
    shadowColor: "#34EAA0",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 10,
  },
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
};
