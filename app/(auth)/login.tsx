import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { getApiBaseUrl } from "../../constants/api";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { useStore } from "../store";

export default function LoginScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const setToken = useStore((s) => s.setToken);
  const initSync = useStore((s) => s.initSync);

  const handleSubmit = async () => {
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    setLoading(true);
    setError("");

    const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
    const payload = isLogin ? { email, password } : { email, password, name };

    const base = getApiBaseUrl();
    try {
      const res = await fetch(`${base}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      let data: { error?: string; token?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error("Invalid response from server. Is the API running on port 3000?");
      }

      if (!res.ok) {
        throw new Error(data.error || "Authentication failed");
      }

      if (!data.token) {
        throw new Error("Invalid server response: missing token");
      }

      setToken(data.token);
      await initSync();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "Failed to fetch" || message.includes("Network request failed")) {
        setError(
          `Cannot reach API at ${base}. Open a second terminal in the project folder and run: npm run api  (then try again; check http://localhost:3000/api/health in the browser)`,
        );
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>FITNESS</Text>
        <Text style={s.subtitle}>
          {isLogin ? "Welcome back, athlete." : "Start your journey."}
        </Text>
      </View>

      <View style={s.form}>
        {!isLogin && (
          <View style={s.inputWrap}>
            <Text style={s.label}>NAME</Text>
            <TextInput
              style={s.input}
              placeholder="How should we call you?"
              placeholderTextColor={COLORS.textMuted}
              value={name}
              onChangeText={setName}
            />
          </View>
        )}

        <View style={s.inputWrap}>
          <Text style={s.label}>EMAIL</Text>
          <TextInput
            style={s.input}
            placeholder="Athlete email"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={s.inputWrap}>
          <Text style={s.label}>PASSWORD</Text>
          <TextInput
            style={s.input}
            placeholder="Secure password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        {error ? <Text style={s.error}>{error}</Text> : null}

        <TouchableOpacity style={s.btn} onPress={handleSubmit} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={COLORS.bg} />
          ) : (
            <Text style={s.btnTxt}>{isLogin ? "LOG IN" : "CREATE ACCOUNT"}</Text>
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={s.footerBtn} onPress={() => setIsLogin(!isLogin)}>
        <Text style={s.footerTxt}>
          {isLogin ? "Need an account? " : "Already an athlete? "}
          <Text style={{ color: COLORS.primary, fontWeight: "bold" }}>
            {isLogin ? "Register" : "Log in"}
          </Text>
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: "center",
    padding: SPACING.xl,
  },
  header: { marginBottom: 40, alignItems: "center" },
  title: {
    fontSize: 42,
    fontWeight: "900",
    color: COLORS.primary,
    letterSpacing: 2,
  },
  subtitle: { fontSize: 16, color: COLORS.subtext, marginTop: 8 },
  form: { width: "100%" },
  inputWrap: { marginBottom: 20 },
  label: {
    color: COLORS.subtext,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 8,
    letterSpacing: 1,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 16,
    color: COLORS.text,
    fontSize: 16,
  },
  btn: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 10,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  btnTxt: { color: COLORS.bg, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  error: { color: COLORS.rose, marginBottom: 15, textAlign: "center", fontWeight: "600" },
  footerBtn: { marginTop: 30, alignItems: "center" },
  footerTxt: { color: COLORS.subtext, fontSize: 14 },
});
