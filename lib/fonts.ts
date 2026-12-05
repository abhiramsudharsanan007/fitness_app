// Fonts loaded at start-up on Android and iOS: Manrope, in the six weights
// the app uses. The web build gets one variable WOFF2 file declared in
// app/+html.tsx instead (see fonts.web.ts).
import { Manrope_300Light, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";

export const APP_FONTS = { Manrope_300Light, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold };
