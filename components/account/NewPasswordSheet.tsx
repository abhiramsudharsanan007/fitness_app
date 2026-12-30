// Choosing a new password: after a password-reset link (which has already
// signed the person in), or from the Account sheet. Also explains a used or
// expired link to someone who is signed in; signed out, the sign-in screen does.
import { useState } from "react";
import { View } from "react-native";

import { Button, Field, Notice, Sheet, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { setNewPassword, useAuthLink } from "@/lib/auth";
import { useStore } from "@/lib/store";

export function NewPasswordSheet() {
  const { newPassword, fromLink, linkError } = useAuthLink();
  const demo = useStore((s) => s.demo);
  const email = useStore((s) => s.email);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const badLink = !newPassword && !!linkError;

  const close = () => {
    useAuthLink.setState({ newPassword: false, fromLink: false, linkError: "" });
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
    <Sheet visible={newPassword || badLink} onClose={close} title={done ? "Password changed" : badLink ? "That link didn’t work" : "Set a new password"}>
      {done ? (
        <View style={{ gap: SPACE.md }}>
          <Notice>Your new password is saved. You’re signed in on this device.</Notice>
          <Button label="Done" full size="lg" onPress={close} />
        </View>
      ) : badLink ? (
        <View style={{ gap: SPACE.md }}>
          <Txt>
            {demo
              ? "It has expired or was already used. Leave the demo and choose “Forgot password?” to get a new one."
              : `It has expired or was already used. You’re already signed in as ${email}, so you can choose a new password here without a link.`}
          </Txt>
          {!demo && <Button label="Choose a new password" full size="lg" onPress={() => useAuthLink.setState({ newPassword: true, fromLink: false, linkError: "" })} />}
          <Button label={demo ? "Close" : "Not now"} variant="plain" full onPress={close} />
        </View>
      ) : (
        <View style={{ gap: SPACE.md }}>
          <Txt variant="caption" tone="muted">
            {fromLink ? "You opened a password-reset link. Choose a new password for your account." : `Choose a new password for ${email}.`}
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
