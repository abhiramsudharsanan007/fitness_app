import { useRouter, type Href } from "expo-router";

import { useStore } from "@/lib/store";

/**
 * Back into the app from a page that's open to everyone (privacy, not found).
 * "/" only exists once signed in and set up; before that the router would
 * quietly stay where it is.
 */
export function useGoHome() {
  const router = useRouter();
  const token = useStore((s) => s.token);
  const onboarded = useStore((s) => s.onboarded);
  const home: Href = !token ? "/login" : !onboarded ? "/wizard" : "/";
  return () => router.replace(home);
}
