// Whether the on-screen keyboard is open (phones only; always false on the web).
// The Android app draws edge to edge, so the window doesn't shrink for the
// keyboard: screens use this to hide the floating tab bar and drop the room
// they keep for it, and KeyboardAvoidingView lifts what's being typed into.
import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setShown(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

/** KeyboardAvoidingView's behaviour: lift the content on both phones, nothing on the web. */
export const KEYBOARD_BEHAVIOR = Platform.OS === "web" ? undefined : ("padding" as const);
