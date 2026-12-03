import Constants from "expo-constants";
import { Platform } from "react-native";

const API_PORT = 3000;
/** When Metro cannot infer your PC’s LAN IP (device / odd setups). */
const LAN_FALLBACK = "192.168.1.109";

/**
 * Base URL for the Express API. Override with `EXPO_PUBLIC_API_URL` in `.env`.
 */
export function getApiBaseUrl(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env && env.trim().length > 0) {
    return env.trim().replace(/\/$/, "");
  }

  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.location?.hostname) {
      const host = window.location.hostname;
      return `http://${host}:${API_PORT}`;
    }
    return `http://localhost:${API_PORT}`;
  }

  const hostUri = (Constants.expoConfig as { hostUri?: string } | null)?.hostUri;
  const debuggerHost = Constants.expoGoConfig?.debuggerHost;

  let host = LAN_FALLBACK;
  const raw = hostUri ?? debuggerHost;
  if (typeof raw === "string" && raw.includes(":")) {
    host = raw.split(":")[0] || host;
  }

  if (Platform.OS === "android" && (host === "localhost" || host === "127.0.0.1")) {
    host = "10.0.2.2";
  }

  return `http://${host}:${API_PORT}`;
}
