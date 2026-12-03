// The Supabase client: sign-in (Supabase Auth) and the user's data (Postgres).
// The URL and publishable key are public by design. Row-level security in the
// database (supabase/migrations) lets each signed-in user reach only their own
// rows, so nothing secret lives in the app.
import "./url-polyfill";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

/** False when .env is missing: the app explains this on the sign-in screen. */
export const supabaseConfigured = !!(url && key);

// The web build is pre-rendered in Node, where there is no browser storage
// and no point refreshing sessions: only keep sessions in a real app/browser.
const inApp = typeof window !== "undefined";

export const supabase = createClient(url || "http://localhost", key || "missing-key", {
  auth: {
    storage: AsyncStorage,
    persistSession: inApp,
    autoRefreshToken: inApp,
    detectSessionInUrl: false,
  },
});
