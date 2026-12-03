// Fonts loaded at start-up on Android and iOS. The web build uses one small
// variable WOFF2 file instead, declared in app/+html.tsx (see fonts.web.ts).
import { Inter_300Light, Inter_400Regular, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";

export const APP_FONTS = { Inter_300Light, Inter_400Regular, Inter_600SemiBold, Inter_700Bold };
