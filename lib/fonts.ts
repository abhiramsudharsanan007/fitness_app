// Fonts loaded at start-up on Android and iOS: Inter for reading text and
// Manrope for titles and big numbers. The web build gets Inter from one small
// variable WOFF2 file declared in app/+html.tsx (see fonts.web.ts).
import { Inter_300Light, Inter_400Regular, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { Manrope_600SemiBold, Manrope_700Bold } from "@expo-google-fonts/manrope";

export const APP_FONTS = { Inter_300Light, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Manrope_600SemiBold, Manrope_700Bold };
