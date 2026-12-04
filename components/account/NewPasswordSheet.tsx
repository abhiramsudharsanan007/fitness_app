// Opens after someone follows a password-reset link: the link has already
// signed them in, so all that's left is choosing the new password.
import { useState } from "react";
import { View } from "react-native";

import { Button, Field, Notice, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { setNewPassword, useAuthLink } from "@/lib/auth";

export function NewPasswordSheet() {
  const open = useAuthLink((s) => s.newPassword);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const close = () => {
    useAuthLink.setState({ newPassword: false });
    setPassword("");
    setAgain("");
    setError("");
    setDone(false);
  };

  const save = async () => {
    setError("");
    if (password.length < 6) return setError("Passwords are at least 6 characters.");
    if (password !== again) return setError("The two passwords don’t match.");
    setBusy(true);
    try {
      await setNewPassword(password);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save the new password. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={open} onClose={close} title={done ? "Password changed" : "Set a new password"}>
      {done ? (
        <View style={{ gap: SPACE.md }}>
          <Notice>Your new password is saved. You’re signed in on this device.</Notice>
          <Button label="Done" full size="lg" onPress={close} />
        </View>
      ) : (
        <View style={{ gap: SPACE.md }}>
          <Txt variant="caption" tone="muted">
            You opened a password-reset link. Choose a new password for your account.
          </Txt>
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry placeholder="At least 6 characters" autoComplete="new-password" textContentType="newPassword" />
          <Field label="Type it again" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={save} />
          {error ? (
            <Txt variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
          <Button label="Save new password" full size="lg" loading={busy} onPress={save} />
        </View>
      )}
    </Sheet>
  );
}
