// Sign-in with Supabase Auth (email and password).
// Supabase keeps the session on the device and refreshes it; this module
// mirrors it into the app's store and starts syncing.
import type { Session } from "@supabase/supabase-js";

import { todayKey } from "./date";
import { useStore } from "./store";
import { supabase, supabaseConfigured } from "./supabase";
import { resetSync, startSync, syncAfterSignIn, syncNow, useSync } from "./sync";

export class AuthError extends Error {}

/** Supabase's messages, in the app's words. */
function explain(e: { message?: string; code?: string; status?: number } | null): string {
  const m = e?.message ?? "";
  if (e?.code === "invalid_credentials" || /invalid login credentials/i.test(m)) return "That email and password don’t match. Check them and try again.";
  if (e?.code === "email_not_confirmed" || /not confirmed/i.test(m)) return "Confirm your email first: open the link we sent you, then sign in.";
  if (e?.code === "user_already_exists" || /already registered/i.test(m)) return "There’s already an account with this email. Sign in instead.";
  if (e?.code === "weak_password" || /password/i.test(m)) return m || "Choose a longer password.";
  if (e?.code === "over_email_send_rate_limit" || e?.status === 429) return "Too many attempts. Wait a minute and try again.";
  if (/fetch|network/i.test(m)) return "Can’t reach the server. Check your connection.";
  return m || "Something went wrong. Try again.";
}

function apply(session: Session, name?: string) {
  const email = session.user.email ?? "";
  const s = useStore.getState();
  if (s.token === session.access_token && s.userId === session.user.id) {
    fixPlaceholderName(session, name);
    return false;
  }
  const fresh = s.userId !== session.user.id || !s.token;
  if (fresh) {
    useStore.getState().signIn({
      token: session.access_token,
      email,
      userId: session.user.id,
      name: name ?? (session.user.user_metadata?.name as string | undefined),
    });
  } else {
    useStore.getState().setToken(session.access_token);
  }
  fixPlaceholderName(session, name);
  return fresh;
}

/**
 * Older sign-ins filled a missing name with the start of the email address
 * ("abhiram.s" from abhiram.s@…). When the account has a real name, use it.
 */
function fixPlaceholderName(session: Session, name?: string) {
  const real = (name ?? (session.user.user_metadata?.name as string | undefined))?.trim();
  const prefix = (session.user.email ?? "").split("@")[0];
  const current = useStore.getState().profile.name;
  if (real && current !== real && (!current || current === prefix)) useStore.setState((s) => ({ profile: { ...s.profile, name: real } }));
}

export async function signInWithEmail(email: string, password: string) {
  if (!supabaseConfigured) throw new AuthError("The app isn’t connected to its database yet (missing .env).");
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new AuthError(explain(error));
  if (apply(data.session)) await syncAfterSignIn();
  fixPlaceholderName(data.session);
}

/** Returns "confirm" when Supabase wants the email address confirmed first. */
export async function signUpWithEmail(email: string, password: string, name?: string): Promise<"signed-in" | "confirm"> {
  if (!supabaseConfigured) throw new AuthError("The app isn’t connected to its database yet (missing .env).");
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: name ? { name } : undefined } });
  if (error) throw new AuthError(explain(error));
  // Supabase hides whether an address is taken: an existing one comes back with no identities.
  if (data.user && data.user.identities?.length === 0) throw new AuthError(explain({ code: "user_already_exists" }));
  if (!data.session) return "confirm";
  if (apply(data.session, name)) await syncAfterSignIn();
  fixPlaceholderName(data.session, name);
  return "signed-in";
}

/** Sign out on this device. The data stays here until another account signs in. */
export async function signOut() {
  useStore.getState().signOut();
  resetSync();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
}

/** A current access token for our backend (refreshed if it's about to expire). */
export async function accessToken(): Promise<string | null> {
  if (!supabaseConfigured) return useStore.getState().token;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

let listening = false;

/** Follow Supabase's session: restore it on start, pick up refreshed tokens. */
export function startAuth() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  startSync();
  supabase.auth.onAuthStateChange((event, session) => {
    // Supabase asks not to await other Supabase calls inside this callback.
    setTimeout(() => {
      // The demo has no Supabase session on purpose.
      if (useStore.getState().demo && !session) {
        void refreshDemo();
        useSync.setState({ ready: true });
        return;
      }
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session)) {
        // No Supabase session (signed out, or an account from before Supabase):
        // show the sign-in screen. The device's data stays.
        if (useStore.getState().token) useStore.getState().signOut();
        useSync.setState({ ready: true });
        return;
      }
      if (!session) return;
      const fresh = apply(session);
      // After the first download too: the account's profile row may still hold the old placeholder.
      if (event === "INITIAL_SESSION" || fresh) void syncAfterSignIn()
          .then(() => fixPlaceholderName(session))
          .catch(() => {});
    }, 0);
  });
}

/**
 * Full reset: deletes every meal, workout, weigh-in, daily log, goal and
 * preference, in the account and on this device. The login itself stays,
 * so the user starts again from setup. Throws (and changes nothing on this
 * device) if the account can't be reached.
 */
export async function resetAllData() {
  const userId = useStore.getState().userId;
  if (userId && supabaseConfigured) {
    // Finish any upload in progress first, so nothing is re-uploaded after the wipe.
    await syncNow("push").catch(() => {});
    for (const table of ["meals", "day_logs", "weights", "workouts"] as const) {
      const { error } = await supabase.from(table).delete().eq("user_id", userId);
      if (error) throw new AuthError(explain(error));
    }
    const { error } = await supabase.from("profiles").delete().eq("id", userId);
    if (error) throw new AuthError(explain(error));
  }
  useStore.getState().resetData();
}

/** Explore the app with sample data, without an account. */
/** The sample data is built around the day it was opened; rebuild it on a later day so Today is never empty. */
async function refreshDemo() {
  const s = useStore.getState();
  if (!s.demo || s.days[todayKey()]) return;
  const { demoData } = await import("./demo");
  s.startDemo(demoData());
}

export async function startDemo() {
  const { demoData } = await import("./demo");
  useStore.getState().startDemo(demoData());
  useSync.setState({ ready: true });
}
