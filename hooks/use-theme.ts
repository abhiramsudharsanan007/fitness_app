import { useWindowDimensions } from "react-native";

import { BREAKPOINT, PALETTES, Palette } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useStore } from "@/lib/store";

/** Current colour palette, following the user's choice or the system setting. */
export function useTheme(): { c: Palette; scheme: "light" | "dark" } {
  const system = useColorScheme() ?? "light";
  const pref = useStore((s) => s.settings.appearance);
  const scheme = pref === "system" ? system : pref;
  return { c: PALETTES[scheme], scheme };
}

/** Responsive layout flags. */
export function useLayout() {
  const { width } = useWindowDimensions();
  return {
    width,
    isWide: width >= BREAKPOINT.wide,
    isXWide: width >= BREAKPOINT.xwide,
    gutter: width >= BREAKPOINT.wide ? 40 : width < 380 ? 16 : 20,
  };
}
