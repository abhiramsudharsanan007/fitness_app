import { Href, useRouter } from "expo-router";
import Head from "expo-router/head";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Brand, Button, Field, Segmented, Txt, StatusScrim } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { KEYBOARD_BEHAVIOR } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { CREDIT } from "@/components/account/AccountSheet";
import { APP_NAME, TAGLINE } from "@/constants/brand";
import { sendPasswordReset, signInWithEmail, signUpWithEmail, startDemo, useAuthLink } from "@/lib/auth";


const AREAS = [
  { color: DATA.calories, label: "Meals" },
  { color: DATA.training, label: "Training" },
  { color: DATA.water, label: "Water" },
  { color: DATA.sleep, label: "Sleep" },
  { color: DATA.weight, label: "Weight" },
];

export default function LoginScreen() {
  const { c } = useTheme();
  const { isWide } = useLayout();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<"signin" | "register" | "forgot">("signin");
  const linkError = useAuthLink((s) => s.linkError);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const passwordRef = useRef<TextInput>(null);

  const register = mode === "register";
  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());

  const forgot = mode === "forgot";

  const sendReset = async () => {
    setError("");
    setNotice("");
    if (!emailValid) return setError("Enter the email address you signed up with.");
    setLoading(true);
    const address = email.trim().toLowerCase();
    try {
      await sendPasswordReset(address);
      setNotice(`If ${address} has an account, a reset link is on its way. Open it on this device to choose a new password.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t send the link. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    setError("");
    setNotice("");
    useAuthLink.setState({ linkError: "" });
    if (!emailValid) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Passwords are at least 6 characters.");
    setLoading(true);
    const address = email.trim().toLowerCase();
    try {
      if (register) {
        const result = await signUpWithEmail(address, password, name.trim() || undefined);
        if (result === "confirm") {
          setMode("signin");
          setNotice(`We sent a confirmation link to ${address}. Open it, then sign in here.`);
        }
      } else {
        await signInWithEmail(address, password);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={{ flex: 1, backgroundColor: c.canvas }}>
      <Head>
        <title>{`${APP_NAME} – ${TAGLINE}`}</title>
      </Head>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + SPACE.xxl, paddingBottom: insets.bottom + SPACE.xl }]}
      >
        <View style={[styles.wrap, isWide && styles.wrapWide]}>
          <View style={[styles.intro, isWide && { flex: 1 }]}>
            <View style={{ marginBottom: SPACE.xl }}>
              <Brand size="lg" />
            </View>
            <Txt variant="hero" style={isWide && { fontSize: 56, lineHeight: 60 }}>
              Your health,{"\n"}in one place.
            </Txt>
            <Txt variant="lead" tone="muted" style={{ marginTop: SPACE.md, maxWidth: 440 }}>
              Log meals in plain words, track workouts set by set, and see how water, sleep and weight move week to week.
            </Txt>
            <View style={styles.areas}>
              {AREAS.map((a) => (
                <View key={a.label} style={styles.area}>
                  <View style={[styles.dot, { backgroundColor: a.color }]} />
                  <Txt variant="caption" tone="muted">
                    {a.label}
                  </Txt>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.form, { backgroundColor: c.surface, borderColor: c.hairline }, isWide && { width: 400 }]}>
            {forgot ? (
              <View style={{ gap: 4 }}>
                <Txt variant="tagline">Reset your password</Txt>
                <Txt variant="caption" tone="muted">
                  Enter the email you signed up with. We’ll send a link to choose a new password.
                </Txt>
              </View>
            ) : (
              <Segmented
                value={mode}
                onChange={(v) => {
                  setMode(v);
                  setError("");
                }}
                options={[
                  { value: "signin", label: "Sign in" },
                  { value: "register", label: "Create account" },
                ]}
              />
            )}
            {linkError ? (
              <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
                {linkError}
              </Txt>
            ) : null}
            {register && (
              <Field label="Name" value={name} onChangeText={setName} placeholder="What should we call you?" autoComplete="name" textContentType="name" />
            )}
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              // No word suggestions: Android keyboards otherwise mark the word being
              // typed with a light box, and an address is one long word.
              autoCorrect={false}
              spellCheck={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType={forgot ? "send" : "next"}
              onSubmitEditing={() => (forgot ? void sendReset() : passwordRef.current?.focus())}
            />
            {!forgot && (
              <View style={{ gap: 2 }}>
                <Field
                  ref={passwordRef}
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 6 characters"
                  secureTextEntry
                  autoComplete={register ? "new-password" : "current-password"}
                  textContentType={register ? "newPassword" : "password"}
                  returnKeyType="go"
                  onSubmitEditing={submit}
                />
                {!register && (
                  <Button
                    label="Forgot password?"
                    variant="plain"
                    size="sm"
                    style={{ alignSelf: "flex-end" }}
                    onPress={() => {
                      setMode("forgot");
                      setError("");
                      setNotice("");
                    }}
                  />
                )}
              </View>
            )}
            {error ? (
              <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
                {error}
              </Txt>
            ) : null}
            {notice ? (
              <Txt variant="caption" tone="muted" accessibilityLiveRegion="polite">
                {notice}
              </Txt>
            ) : null}
            {forgot ? (
              <>
                <Button label="Send reset link" onPress={sendReset} loading={loading} full size="lg" />
                <Button
                  label="Back to sign in"
                  variant="plain"
                  full
                  onPress={() => {
                    setMode("signin");
                    setError("");
                    setNotice("");
                  }}
                />
              </>
            ) : (
              <>
                <Button label={register ? "Create account" : "Sign in"} onPress={submit} loading={loading} full size="lg" />
                {register && (
                  <Txt variant="footnote" tone="muted" center>
                    By creating an account you agree to the{" "}
                    <Txt variant="footnote" tone="primary" onPress={() => router.push("/legal" as Href)} accessibilityRole="link">
                      privacy policy and terms
                    </Txt>
                    .
                  </Txt>
                )}
              </>
            )}
            <Button label="Explore with sample data" icon="eye-outline" variant="plain" full onPress={() => void startDemo()} />
          </View>
        </View>
        <Txt variant="footnote" tone="muted" center style={{ marginTop: SPACE.xl, fontSize: 11 }}>
          {CREDIT}
        </Txt>
      </ScrollView>
      {/* Text scrolling under the phone's clock fades out instead of overlapping it. */}
      {insets.top > 0 ? <StatusScrim height={insets.top} color={c.canvas} /> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20 },
  wrap: { width: "100%", maxWidth: 440, alignSelf: "center", gap: SPACE.xl },
  wrapWide: { maxWidth: 1000, flexDirection: "row", alignItems: "center", gap: SPACE.xxl },
  intro: { gap: 0 },
  areas: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: SPACE.lg },
  area: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  form: { borderRadius: 18, borderWidth: 1, padding: SPACE.lg, gap: SPACE.md },
});
