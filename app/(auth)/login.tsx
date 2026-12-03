import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Brand, Button, Field, Segmented, Txt } from "@/components/ui";
import { DATA, SPACE } from "@/constants/theme";
import { useLayout, useTheme } from "@/hooks/use-theme";
import { CREDIT } from "@/components/account/AccountSheet";
import { signInWithEmail, signUpWithEmail, startDemo } from "@/lib/auth";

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
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const passwordRef = useRef<TextInput>(null);

  const register = mode === "register";
  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());

  const submit = async () => {
    setError("");
    setNotice("");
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
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.canvas }}>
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
            {register && (
              <Field label="Name" value={name} onChangeText={setName} placeholder="What should we call you?" autoComplete="name" textContentType="name" />
            )}
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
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
            <Button label={register ? "Create account" : "Sign in"} onPress={submit} loading={loading} full size="lg" />
            <Button label="Explore with sample data" icon="eye-outline" variant="plain" full onPress={() => void startDemo()} />
          </View>
        </View>
        <Txt variant="footnote" tone="muted" center style={{ marginTop: SPACE.xl, fontSize: 11 }}>
          {CREDIT}
        </Txt>
      </ScrollView>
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
