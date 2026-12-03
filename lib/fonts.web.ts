// On the web, Inter comes from public/fonts/inter-var-latin.woff2 (48 KB for
// every weight), declared with font-display: swap in app/+html.tsx. Manrope,
// for titles and big numbers, loads here in the two weights the app uses.
import { Manrope_600SemiBold, Manrope_700Bold } from "@expo-google-fonts/manrope";

export const APP_FONTS = { Manrope_600SemiBold, Manrope_700Bold };
