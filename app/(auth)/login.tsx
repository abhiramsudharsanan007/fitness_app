import { Href, useRouter } from "expo-router";
import Head from "expo-router/head";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Brand, Button, Field, Segmented, Txt, StatusScrim } from "@/components/ui";
import { RADIUS, SPACE } from "@/constants/theme";
import { KEYBOARD_BEHAVIOR, useFieldInView, useKeyboardShown } from "@/hooks/use-keyboard";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { CREDIT } from "@/components/account/AccountSheet";
import { LiftPhase, LiftStage } from "@/components/welcome/LiftStage";
import { APP_NAME, TAGLINE } from "@/constants/brand";
import { sendPasswordReset, signInWithEmail, signUpWithEmail, startDemo, useAuthLink } from "@/lib/auth";

/** The lift gets a head start, so it can be seen before the app opens. */
const HEAD_START = 520;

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
  // While typing on a phone, the scene shrinks so the form fits above the keyboard.
  const typing = useKeyboardShown();
  const { scroll, reveal } = useFieldInView();
  const [phase, setPhase] = useState<LiftPhase>("ready");
  const passwordRef = useRef<TextInput>(null);

  const register = mode === "register";
  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());

  const forgot = mode === "forgot";

  // What's on the bar: one pair of plates per finished field.
  const fields = forgot ? [emailValid] : register ? [!!name.trim(), emailValid, password.length >= 6] : [emailValid, password.length >= 6];
  const loaded = fields.filter(Boolean).length;
  const line = phase === "fail" ? "No lift. Reset and go again." : phase !== "ready" ? "Up!" : loaded === fields.length ? (forgot ? "Ready. Send the link." : "Loaded. Lift it.") : loaded === 0 ? "Fill in your details to load the bar" : `${fields.length - loaded} more to load`;
  const lift = async (work: () => Promise<unknown>) => {
    setPhase("lift");
    await new Promise((done) => setTimeout(done, HEAD_START));
    await work();
  };
  // Changing anything after a miss puts the bar back on the shoulders.
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPhase("ready");
  };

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
        let result = "";
        await lift(async () => { result = await signUpWithEmail(address, password, name.trim() || undefined); });
        setPhase("good");
        if (result === "confirm") {
          setMode("signin");
          setPhase("ready");
          setNotice(`We sent a confirmation link to ${address}. Open it, then sign in here.`);
        }
      } else {
        await lift(() => signInWithEmail(address, password));
        setPhase("good");
      }
    } catch (e) {
      setPhase("fail");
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
        {...scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + (isWide ? SPACE.xxl : SPACE.lg), paddingBottom: insets.bottom + SPACE.xl }]}
      >
        <View style={[styles.wrap, isWide && styles.wrapWide]}>
          <View style={[styles.intro, isWide && { flex: 1 }]}>
            {!typing && <Brand size={isWide ? "lg" : "md"} />}
            <LiftStage loaded={loaded} total={fields.length} phase={phase} line={line} height={isWide ? 330 : typing ? 132 : 236} />
            {!typing && <View style={{ gap: SPACE.xs }}>
              <Txt variant={isWide ? "hero" : "display"}>Load the bar.</Txt>
              <Txt variant={isWide ? "lead" : "body"} tone="muted" style={{ maxWidth: 460 }}>
                Your training, food and sleep in one place. Every day you show up adds a mountain to your range.
              </Txt>
            </View>}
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
                  setPhase("ready");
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
              <Field label="Name" value={name} onChangeText={edit(setName)} onFocus={reveal} placeholder="What should we call you?" autoComplete="name" textContentType="name" />
            )}
            <Field
              label="Email"
              value={email}
              onChangeText={edit(setEmail)}
              onFocus={reveal}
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
                  onChangeText={edit(setPassword)}
                  onFocus={reveal}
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
            <Button label="Explore with sample data" icon="eye-outline" variant="plain" full disabled={loading} onPress={() => { setLoading(true); void lift(startDemo).finally(() => setLoading(false)); }} />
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
  wrap: { width: "100%", maxWidth: 440, alignSelf: "center", gap: SPACE.lg },
  wrapWide: { maxWidth: 1000, flexDirection: "row", alignItems: "center", gap: SPACE.xxl },
  intro: { gap: SPACE.md },
  form: { borderRadius: RADIUS.xl, borderWidth: 1, padding: SPACE.lg, gap: SPACE.md },
});
